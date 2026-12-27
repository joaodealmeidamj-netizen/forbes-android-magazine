package expo.modules.omniastorage

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.database.ContentObserver
import android.database.Cursor
import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.FileObserver
import android.os.Handler
import android.os.Looper
import android.os.StatFs
import android.os.storage.StorageManager
import android.provider.MediaStore
import android.provider.Settings
import android.util.Size
import android.webkit.MimeTypeMap
import androidx.core.content.FileProvider
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import java.security.MessageDigest
import java.text.Normalizer

/** Acesso ao armazenamento real do Android: pastas e ficheiros do telefone, sem cópias nem dados fictícios. */
class OmniaStorageModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val observers = mutableMapOf<String, FileObserver>()
  private val libraryObservers = mutableListOf<ContentObserver>()

  override fun definition() = ModuleDefinition {
    Name("OmniaStorage")

    Events("onChange", "onLibraryChange")

    Function("hasAllFilesAccess") { hasAllFilesAccess() }

    Function("openAllFilesAccessSettings") { openAllFilesAccessSettings() }

    AsyncFunction("getRoots") { getRoots() }

    AsyncFunction("getLocations") { getLocations() }

    AsyncFunction("listDirectory") { path: String -> listDirectory(path) }

    AsyncFunction("getInfo") { path: String -> getInfo(path) }

    Function("startWatching") { path: String -> startWatching(path) }

    Function("stopWatching") { path: String -> stopWatching(path) }

    AsyncFunction("createDirectory") { parent: String, name: String -> createDirectory(parent, name) }

    AsyncFunction("rename") { path: String, name: String -> rename(path, name) }

    AsyncFunction("copy") { paths: List<String>, destination: String -> transfer(paths, destination, false) }

    AsyncFunction("move") { paths: List<String>, destination: String -> transfer(paths, destination, true) }

    AsyncFunction("delete") { paths: List<String> -> delete(paths) }

    AsyncFunction("search") { query: String, kind: String, since: Double, limit: Int -> searchFiles(query, kind, since, limit) }

    AsyncFunction("analyze") { analyzeStorage() }

    // Bibliotecas reais do MediaStore: fotografias, vídeos, áudio e documentos.
    AsyncFunction("queryLibrary") { kind: String -> queryLibrary(kind) }

    AsyncFunction("thumbnail") { uri: String, kind: String, key: String, size: Int -> thumbnail(uri, kind, key, size) }

    Function("startLibraryWatch") { startLibraryWatch() }

    Function("stopLibraryWatch") { stopLibraryWatch() }

    Function("openFile") { path: String, mime: String? -> openFile(path, mime) }

    Function("shareFiles") { paths: List<String>, mime: String? -> shareFiles(paths, mime) }

    OnDestroy {
      observers.values.forEach { it.stopWatching() }
      observers.clear()
      stopLibraryWatch()
    }
  }

  // Android 11+ usa "Acesso a todos os ficheiros"; versões anteriores usam as permissões clássicas de leitura e escrita.
  private fun hasAllFilesAccess(): Boolean {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      return Environment.isExternalStorageManager()
    }
    val read = context.checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED
    val write = context.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED
    return read && write
  }

  // Abre o ecrã do sistema onde o utilizador concede o acesso. Só existe a partir do Android 11.
  private fun openAllFilesAccessSettings() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return
    val direct = Intent(
      Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
      Uri.parse("package:${context.packageName}")
    ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      context.startActivity(direct)
    } catch (e: Exception) {
      val list = Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(list)
    }
  }

  @Suppress("DEPRECATION")
  private fun getRoots(): List<Map<String, Any?>> {
    val roots = mutableListOf<Map<String, Any?>>()
    val primary = Environment.getExternalStorageDirectory()
    roots.add(rootOf("internal", "Armazenamento interno", primary, true))

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val manager = context.getSystemService(Context.STORAGE_SERVICE) as StorageManager
      for (volume in manager.storageVolumes) {
        val dir = volume.directory ?: continue
        if (volume.isPrimary || volume.state != Environment.MEDIA_MOUNTED) continue
        roots.add(rootOf(volume.uuid ?: dir.name, volume.getDescription(context), dir, false))
      }
    }
    return roots
  }

  private fun rootOf(id: String, name: String, dir: File, primary: Boolean): Map<String, Any?> {
    var total = 0L
    var free = 0L
    try {
      val stat = StatFs(dir.path)
      total = stat.totalBytes
      free = stat.availableBytes
    } catch (e: Exception) {
      // Sem medidas: a página mostra só o nome.
    }
    return mapOf("id" to id, "name" to name, "path" to dir.absolutePath, "primary" to primary, "total" to total, "free" to free)
  }

  // As localizações padrão do telefone que existem de facto.
  @Suppress("DEPRECATION")
  private fun getLocations(): List<Map<String, Any?>> {
    val root = Environment.getExternalStorageDirectory()
    val candidates = listOf(
      Triple("downloads", "Downloads", Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)),
      Triple("documents", "Documentos", Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS)),
      Triple("images", "Imagens", Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES)),
      Triple("camera", "Câmara", Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DCIM)),
      Triple("music", "Música", Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MUSIC)),
      Triple("videos", "Vídeos", Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES)),
      Triple(
        "bluetooth",
        "Bluetooth",
        listOf(File(root, "Bluetooth"), File(root, "Download/Bluetooth"), File(root, "Downloads/Bluetooth")).firstOrNull { it.isDirectory }
      )
    )
    return candidates
      .filter { (_, _, dir) -> dir != null && dir.isDirectory }
      .map { (id, name, dir) -> mapOf("id" to id, "name" to name, "path" to dir!!.absolutePath) }
  }

  private fun listDirectory(path: String): List<Map<String, Any?>> {
    val dir = File(path)
    if (!dir.isDirectory) throw StorageException("Esta pasta já não existe.")
    val files = dir.listFiles() ?: throw StorageException("O Starbook não tem permissão para ler esta pasta.")
    return files.map { entryOf(it) }
  }

  private fun entryOf(file: File): Map<String, Any?> {
    val directory = file.isDirectory
    return mapOf(
      "name" to file.name,
      "path" to file.absolutePath,
      "isDirectory" to directory,
      "size" to if (directory) 0L else file.length(),
      "modified" to file.lastModified(),
      "mime" to if (directory) null else mimeOf(file.name),
      "hidden" to file.name.startsWith("."),
      "items" to if (directory) (file.list()?.size ?: 0) else null
    )
  }

  private fun getInfo(path: String): Map<String, Any?> {
    val file = File(path)
    if (!file.exists()) throw StorageException("Este ficheiro já não existe.")
    val directory = file.isDirectory
    val size = if (directory) file.walkTopDown().filter { it.isFile }.sumOf { it.length() } else file.length()
    return mapOf(
      "name" to file.name,
      "path" to file.absolutePath,
      "parent" to file.parent,
      "isDirectory" to directory,
      "size" to size,
      "modified" to file.lastModified(),
      "readable" to file.canRead(),
      "writable" to file.canWrite(),
      "mime" to if (directory) null else mimeOf(file.name),
      "items" to if (directory) (file.list()?.size ?: 0) else null
    )
  }

  private fun mimeOf(name: String): String? {
    val extension = name.substringAfterLast('.', "").lowercase()
    if (extension.isEmpty()) return null
    return MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension)
  }

  // Avisa o Starbook quando algo muda dentro da pasta, seja pelo Starbook ou por outra aplicação.
  @Suppress("DEPRECATION")
  private fun startWatching(path: String) {
    stopWatching(path)
    val mask = FileObserver.CREATE or FileObserver.DELETE or FileObserver.MOVED_FROM or
      FileObserver.MOVED_TO or FileObserver.CLOSE_WRITE or FileObserver.DELETE_SELF or FileObserver.MOVE_SELF
    val observer = object : FileObserver(path, mask) {
      override fun onEvent(event: Int, name: String?) {
        sendEvent("onChange", mapOf("path" to path, "name" to name))
      }
    }
    observer.startWatching()
    observers[path] = observer
  }

  private fun stopWatching(path: String) {
    observers.remove(path)?.stopWatching()
  }

  // ---- Alterações ao armazenamento real: o gestor de ficheiros do telefone vê o mesmo que o Starbook. ----

  private fun canonical(file: File): String = try {
    file.canonicalPath
  } catch (e: Exception) {
    file.absolutePath
  }

  // A raiz de cada unidade nunca se elimina nem se move.
  @Suppress("DEPRECATION")
  private fun protectedRoots(): Set<String> {
    val roots = mutableSetOf(canonical(Environment.getExternalStorageDirectory()))
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val manager = context.getSystemService(Context.STORAGE_SERVICE) as StorageManager
      manager.storageVolumes.forEach { volume -> volume.directory?.let { roots.add(canonical(it)) } }
    }
    return roots
  }

  private fun validName(raw: String): String {
    val name = raw.trim()
    if (name.isEmpty() || name == "." || name == ".." || name.contains('/') || name.length > 255) {
      throw StorageException("Este nome não é válido.")
    }
    return name
  }

  private fun filesUnder(file: File): List<String> =
    if (file.isDirectory) file.walkTopDown().filter { it.isFile }.take(5000).map { it.absolutePath }.toList()
    else listOf(file.absolutePath)

  // Avisa o sistema, para a Galeria e as outras aplicações verem as alterações logo.
  private fun scan(paths: List<String>) {
    if (paths.isEmpty()) return
    try {
      MediaScannerConnection.scanFile(context, paths.toTypedArray(), null, null)
    } catch (e: Exception) {
      // O ficheiro já foi alterado; só a atualização da Galeria pode demorar mais.
    }
  }

  private fun uniqueTarget(directory: File, name: String): File {
    var target = File(directory, name)
    if (!target.exists()) return target
    val dot = name.lastIndexOf('.')
    val hasExtension = dot > 0 && !File(directory, name).isDirectory
    val base = if (hasExtension) name.substring(0, dot) else name
    val extension = if (hasExtension) name.substring(dot) else ""
    var number = 1
    while (target.exists()) {
      target = File(directory, "$base ($number)$extension")
      number++
    }
    return target
  }

  private fun createDirectory(parent: String, name: String): String {
    val parentDir = File(parent)
    if (!parentDir.isDirectory) throw StorageException("A pasta de destino já não existe.")
    val dir = File(parentDir, validName(name))
    if (dir.exists()) throw StorageException("Já existe uma pasta ou um ficheiro com este nome.")
    if (!dir.mkdirs()) throw StorageException("Não foi possível criar a pasta.")
    return dir.absolutePath
  }

  private fun rename(path: String, name: String): String {
    val file = File(path)
    if (!file.exists()) throw StorageException("Este item já não existe.")
    if (canonical(file) in protectedRoots()) throw StorageException("Não é possível mudar o nome desta pasta.")
    val target = File(file.parentFile, validName(name))
    if (target.exists()) throw StorageException("Já existe uma pasta ou um ficheiro com este nome.")
    val before = filesUnder(file)
    if (!file.renameTo(target)) throw StorageException("Não foi possível mudar o nome.")
    scan(before + filesUnder(target))
    return target.absolutePath
  }

  private fun transfer(paths: List<String>, destination: String, move: Boolean): List<String> {
    val destDir = File(destination)
    if (!destDir.isDirectory) throw StorageException("A pasta de destino já não existe.")
    if (!destDir.canWrite()) throw StorageException("O Starbook não pode escrever nesta pasta.")
    val destCanonical = canonical(destDir)
    val guarded = protectedRoots()
    val results = mutableListOf<String>()
    val toScan = mutableListOf<String>()

    for (path in paths) {
      val source = File(path)
      if (!source.exists()) throw StorageException("\"${source.name}\" já não existe.")
      val sourceCanonical = canonical(source)
      if (move && sourceCanonical in guarded) throw StorageException("Não é possível mover esta pasta.")
      if (source.isDirectory && (destCanonical == sourceCanonical || destCanonical.startsWith(sourceCanonical + File.separator))) {
        throw StorageException("Não é possível colocar uma pasta dentro dela própria.")
      }
      if (move && canonical(source.parentFile ?: destDir) == destCanonical) {
        results.add(source.absolutePath)
        continue
      }
      val target = uniqueTarget(destDir, source.name)
      val before = filesUnder(source)
      try {
        if (move) {
          if (!source.renameTo(target)) {
            // Outra unidade ou outro volume: copia e só depois apaga o original.
            source.copyRecursively(target, overwrite = false)
            if (!source.deleteRecursively()) throw StorageException("Copiado, mas não foi possível apagar o original de \"${source.name}\".")
          }
        } else {
          source.copyRecursively(target, overwrite = false)
        }
      } catch (e: StorageException) {
        throw e
      } catch (e: Exception) {
        throw StorageException("Não foi possível ${if (move) "mover" else "copiar"} \"${source.name}\".")
      }
      results.add(target.absolutePath)
      toScan.addAll(filesUnder(target))
      if (move) toScan.addAll(before)
    }
    scan(toScan)
    return results
  }

  private fun delete(paths: List<String>): Int {
    val guarded = protectedRoots()
    val toScan = mutableListOf<String>()
    var count = 0
    for (path in paths) {
      val file = File(path)
      if (canonical(file) in guarded) throw StorageException("Não é possível eliminar a raiz do armazenamento.")
      if (!file.exists()) continue
      toScan.addAll(filesUnder(file))
      if (!file.deleteRecursively()) throw StorageException("Não foi possível eliminar \"${file.name}\".")
      count++
    }
    scan(toScan)
    return count
  }

  // ---- Bibliotecas reais (MediaStore): o que o telefone indexou, sem cópias nem dados fictícios. ----

  private val documentExtensions = listOf(
    "pdf", "doc", "docx", "docm", "dot", "dotx", "xls", "xlsx", "xlsm", "xlt", "xltx", "ppt", "pptx", "pptm", "pps", "ppsx",
    "txt", "rtf", "odt", "ods", "odp", "csv", "tsv", "md", "epub", "pages", "numbers", "key"
  )

  private fun Cursor.text(index: Int): String? = if (index < 0 || isNull(index)) null else getString(index)

  private fun Cursor.number(index: Int): Long = if (index < 0 || isNull(index)) 0L else getLong(index)

  // O MediaStore escreve "<unknown>" quando o ficheiro não traz o dado.
  private fun known(value: String?): String? {
    val text = value?.trim()
    return if (text.isNullOrEmpty() || text == "<unknown>") null else text
  }

  // Caminhos escondidos (".trashed-…", ".thumbnails") nunca fazem parte da biblioteca.
  private fun hidden(path: String?, name: String): Boolean {
    if (name.startsWith(".")) return true
    return path != null && path.split('/').any { it.startsWith(".") && it.length > 1 }
  }

  @Suppress("DEPRECATION")
  private fun queryLibrary(kind: String): List<Map<String, Any?>> {
    val base: Uri = when (kind) {
      "photos" -> MediaStore.Images.Media.EXTERNAL_CONTENT_URI
      "videos" -> MediaStore.Video.Media.EXTERNAL_CONTENT_URI
      "audio" -> MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
      "documents" -> MediaStore.Files.getContentUri("external")
      else -> throw StorageException("Tipo de biblioteca desconhecido.")
    }
    val columns = mutableListOf(
      MediaStore.MediaColumns._ID,
      MediaStore.MediaColumns.DISPLAY_NAME,
      MediaStore.MediaColumns.SIZE,
      MediaStore.MediaColumns.DATE_MODIFIED,
      MediaStore.MediaColumns.DATE_ADDED,
      MediaStore.MediaColumns.MIME_TYPE,
      MediaStore.MediaColumns.DATA
    )
    if (kind == "photos" || kind == "videos") {
      columns.add(MediaStore.MediaColumns.WIDTH)
      columns.add(MediaStore.MediaColumns.HEIGHT)
      columns.add(MediaStore.Images.Media.DATE_TAKEN)
    }
    if (kind == "videos" || kind == "audio") columns.add(MediaStore.MediaColumns.DURATION)
    if (kind == "audio") {
      columns.addAll(
        listOf(
          MediaStore.Audio.Media.TITLE, MediaStore.Audio.Media.ARTIST, MediaStore.Audio.Media.ALBUM,
          MediaStore.Audio.Media.IS_MUSIC, MediaStore.Audio.Media.IS_RINGTONE, MediaStore.Audio.Media.IS_NOTIFICATION,
          MediaStore.Audio.Media.IS_ALARM, MediaStore.Audio.Media.IS_PODCAST
        )
      )
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) columns.add("is_recording")
    }

    var selection: String? = null
    var args: Array<String>? = null
    if (kind == "documents") {
      selection = documentExtensions.joinToString(" OR ", "(", ")") { "LOWER(${MediaStore.MediaColumns.DISPLAY_NAME}) LIKE ?" }
      args = documentExtensions.map { "%.$it" }.toTypedArray()
    }

    val items = mutableListOf<Map<String, Any?>>()
    val seen = HashSet<String>()
    val stale = mutableListOf<String>()

    context.contentResolver.query(base, columns.toTypedArray(), selection, args, null)?.use { c ->
      val iId = c.getColumnIndexOrThrow(MediaStore.MediaColumns._ID)
      val iName = c.getColumnIndex(MediaStore.MediaColumns.DISPLAY_NAME)
      val iSize = c.getColumnIndex(MediaStore.MediaColumns.SIZE)
      val iModified = c.getColumnIndex(MediaStore.MediaColumns.DATE_MODIFIED)
      val iAdded = c.getColumnIndex(MediaStore.MediaColumns.DATE_ADDED)
      val iMime = c.getColumnIndex(MediaStore.MediaColumns.MIME_TYPE)
      val iData = c.getColumnIndex(MediaStore.MediaColumns.DATA)
      val iWidth = c.getColumnIndex(MediaStore.MediaColumns.WIDTH)
      val iHeight = c.getColumnIndex(MediaStore.MediaColumns.HEIGHT)
      val iTaken = c.getColumnIndex(MediaStore.Images.Media.DATE_TAKEN)
      val iDuration = c.getColumnIndex(MediaStore.MediaColumns.DURATION)
      val iTitle = c.getColumnIndex(MediaStore.Audio.Media.TITLE)
      val iArtist = c.getColumnIndex(MediaStore.Audio.Media.ARTIST)
      val iAlbum = c.getColumnIndex(MediaStore.Audio.Media.ALBUM)
      val iMusic = c.getColumnIndex(MediaStore.Audio.Media.IS_MUSIC)
      val iRingtone = c.getColumnIndex(MediaStore.Audio.Media.IS_RINGTONE)
      val iNotification = c.getColumnIndex(MediaStore.Audio.Media.IS_NOTIFICATION)
      val iAlarm = c.getColumnIndex(MediaStore.Audio.Media.IS_ALARM)
      val iPodcast = c.getColumnIndex(MediaStore.Audio.Media.IS_PODCAST)
      val iRecording = c.getColumnIndex("is_recording")

      while (c.moveToNext()) {
        val id = c.getLong(iId)
        val path = c.text(iData)
        val name = c.text(iName) ?: path?.substringAfterLast('/') ?: continue
        if (hidden(path, name)) continue
        // Entradas que o MediaStore ainda guarda, mas cujo ficheiro já não existe: não se mostram e são limpas.
        if (path != null && !File(path).exists()) {
          stale.add(path)
          continue
        }
        // Um ficheiro só entra uma vez, mesmo que o MediaStore o liste duas (também por caminhos equivalentes).
        val identity = if (path != null) canonical(File(path)).lowercase() else "id:$id"
        if (!seen.add(identity)) continue
        // Ficheiros vazios ou ainda a ser escritos não são ficheiros reais.
        if (c.number(iSize) <= 0L && kind != "documents") continue

        val modified = c.number(iModified) * 1000
        val taken = c.number(iTaken)
        val added = c.number(iAdded) * 1000
        val item = mutableMapOf<String, Any?>(
          "id" to id.toString(),
          "name" to name,
          "uri" to ContentUris.withAppendedId(base, id).toString(),
          "path" to path,
          "mime" to (c.text(iMime) ?: mimeOf(name)),
          "size" to c.number(iSize),
          "modified" to modified,
          "date" to (if (taken > 0) taken else if (modified > 0) modified else added)
        )
        if (kind == "photos" || kind == "videos") {
          item["width"] = c.number(iWidth)
          item["height"] = c.number(iHeight)
        }
        if (kind == "videos" || kind == "audio") item["duration"] = c.number(iDuration)
        if (kind == "audio") {
          var title = known(c.text(iTitle))
          var artist = known(c.text(iArtist))
          var album = known(c.text(iAlbum))
          var length = c.number(iDuration)
          // O MediaStore às vezes não leu as etiquetas do ficheiro: lê-se o próprio ficheiro, uma só vez.
          if (path != null && (length <= 0L || (title == null && artist == null && album == null))) {
            val tags = audioTags(path, id, modified)
            title = title ?: tags["title"] as String?
            artist = artist ?: tags["artist"] as String?
            album = album ?: tags["album"] as String?
            if (length <= 0L) length = (tags["duration"] as Long?) ?: 0L
            item["duration"] = length
          }
          item["title"] = title
          item["artist"] = artist
          item["album"] = album
          item["category"] = when {
            iRecording >= 0 && c.number(iRecording) == 1L -> "recording"
            c.number(iPodcast) == 1L -> "podcast"
            c.number(iRingtone) == 1L -> "ringtone"
            c.number(iNotification) == 1L -> "notification"
            c.number(iAlarm) == 1L -> "alarm"
            c.number(iMusic) == 1L -> "music"
            else -> "other"
          }
        }
        items.add(item)
      }
    }
    scan(stale)
    return items.sortedByDescending { (it["date"] as? Long) ?: 0L }
  }

  // Etiquetas lidas do próprio ficheiro de áudio; guardadas enquanto o ficheiro não muda.
  private val tagCache = HashMap<String, Map<String, Any?>>()

  private fun audioTags(path: String, id: Long, modified: Long): Map<String, Any?> {
    val key = "$id-$modified"
    tagCache[key]?.let { return it }
    val retriever = MediaMetadataRetriever()
    val tags = try {
      retriever.setDataSource(path)
      mapOf(
        "title" to known(retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE)),
        "artist" to known(retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST)),
        "album" to known(retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM)),
        "duration" to retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()
      )
    } catch (e: Exception) {
      mapOf("title" to null, "artist" to null, "album" to null, "duration" to null)
    } finally {
      try {
        retriever.release()
      } catch (e: Exception) {
        // Nada a libertar.
      }
    }
    tagCache[key] = tags
    return tags
  }

  // Miniatura real do ficheiro, guardada na cache do Starbook; null quando o ficheiro não tem imagem (por exemplo, música sem capa).
  @Suppress("DEPRECATION")
  private fun thumbnail(uri: String, kind: String, key: String, size: Int): String? {
    val dir = File(context.cacheDir, "omnia-thumbs")
    dir.mkdirs()
    val out = File(dir, "$kind-$key-$size.jpg")
    if (out.isFile && out.length() > 0) return Uri.fromFile(out).toString()

    val target = Uri.parse(uri)
    val bitmap: Bitmap? = try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        context.contentResolver.loadThumbnail(target, Size(size, size), null)
      } else {
        val id = ContentUris.parseId(target)
        when (kind) {
          "photos" -> MediaStore.Images.Thumbnails.getThumbnail(context.contentResolver, id, MediaStore.Images.Thumbnails.MINI_KIND, null)
          "videos" -> MediaStore.Video.Thumbnails.getThumbnail(context.contentResolver, id, MediaStore.Video.Thumbnails.MINI_KIND, null)
          else -> null
        }
      }
    } catch (e: Exception) {
      null
    }
    if (bitmap == null) return null
    return try {
      FileOutputStream(out).use { bitmap.compress(Bitmap.CompressFormat.JPEG, 85, it) }
      Uri.fromFile(out).toString()
    } catch (e: Exception) {
      null
    }
  }

  // Avisa o Starbook quando o MediaStore muda: uma fotografia nova, um vídeo descarregado, um ficheiro apagado ou movido.
  private fun startLibraryWatch() {
    if (libraryObservers.isNotEmpty()) return
    val handler = Handler(Looper.getMainLooper())
    val targets = listOf(
      "photos" to MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
      "videos" to MediaStore.Video.Media.EXTERNAL_CONTENT_URI,
      "audio" to MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
      "documents" to MediaStore.Files.getContentUri("external")
    )
    for ((kind, uri) in targets) {
      val observer = object : ContentObserver(handler) {
        override fun onChange(selfChange: Boolean) {
          sendEvent("onLibraryChange", mapOf("kind" to kind))
        }
      }
      context.contentResolver.registerContentObserver(uri, true, observer)
      libraryObservers.add(observer)
    }
  }

  private fun stopLibraryWatch() {
    libraryObservers.forEach { context.contentResolver.unregisterContentObserver(it) }
    libraryObservers.clear()
  }

  private fun uriFor(file: File): Uri =
    FileProvider.getUriForFile(context, "${context.packageName}.omniastorage.fileprovider", file)

  private fun openFile(path: String, mime: String?) {
    val file = File(path)
    if (!file.isFile) throw StorageException("Este ficheiro já não existe.")
    val intent = Intent(Intent.ACTION_VIEW)
      .setDataAndType(uriFor(file), mime ?: mimeOf(file.name) ?: "*/*")
      .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      context.startActivity(intent)
    } catch (e: ActivityNotFoundException) {
      throw StorageException("Não há nenhuma aplicação no telefone que abra este tipo de ficheiro.")
    }
  }

  private fun shareFiles(paths: List<String>, mime: String?) {
    val files = paths.map { File(it) }.filter { it.isFile }
    if (files.isEmpty()) throw StorageException("Escolhe ficheiros para partilhar. As pastas não se podem partilhar.")
    val uris = ArrayList(files.map { uriFor(it) })
    val intent = if (uris.size == 1) {
      Intent(Intent.ACTION_SEND)
        .putExtra(Intent.EXTRA_STREAM, uris[0])
        .setType(mime ?: mimeOf(files[0].name) ?: "*/*")
    } else {
      Intent(Intent.ACTION_SEND_MULTIPLE)
        .putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
        .setType("*/*")
    }
    val clip = ClipData.newRawUri(null, uris[0])
    for (i in 1 until uris.size) clip.addItem(ClipData.Item(uris[i]))
    intent.clipData = clip
    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    context.startActivity(Intent.createChooser(intent, null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }

  // ---- Pesquisa e limpeza: percorrem o armazenamento real, sem pastas ocultas nem a pasta Android do sistema. ----

  @Suppress("DEPRECATION")
  private fun storageRoots(): List<File> {
    val roots = mutableListOf(Environment.getExternalStorageDirectory())
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val manager = context.getSystemService(Context.STORAGE_SERVICE) as StorageManager
      for (volume in manager.storageVolumes) {
        val dir = volume.directory ?: continue
        if (!volume.isPrimary && volume.state == Environment.MEDIA_MOUNTED) roots.add(dir)
      }
    }
    return roots
  }

  // Visita cada pasta e ficheiro. Quando `visit` devolve false, a pesquisa pára.
  private fun walkStorage(roots: List<File>, visit: (File) -> Boolean) {
    for (root in roots) {
      val stack = ArrayDeque<File>()
      stack.add(root)
      while (stack.isNotEmpty()) {
        val dir = stack.removeLast()
        val children = dir.listFiles() ?: continue
        for (child in children) {
          if (child.name.startsWith(".")) continue
          if (child.isDirectory) {
            if (dir == root && child.name == "Android") continue
            stack.add(child)
          }
          if (!visit(child)) return
        }
      }
    }
  }

  // Texto sem acentos e em minúsculas, para "musica" encontrar "Música".
  private fun foldText(text: String): String =
    Normalizer.normalize(text, Normalizer.Form.NFD).replace(Regex("\\p{M}+"), "").lowercase()

  private fun kindOfFile(file: File): String {
    if (file.isDirectory) return "folder"
    val mime = mimeOf(file.name) ?: return "other"
    return when {
      mime.startsWith("image/") -> "photos"
      mime.startsWith("video/") -> "videos"
      mime.startsWith("audio/") -> "audio"
      mime == "application/pdf" || mime.startsWith("text/") || mime.contains("document") || mime.contains("sheet") ||
        mime.contains("presentation") || mime.contains("msword") || mime.contains("excel") || mime.contains("powerpoint") -> "documents"
      else -> "other"
    }
  }

  private fun searchFiles(query: String, kind: String, since: Double, limit: Int): List<Map<String, Any?>> {
    val needle = foldText(query.trim())
    val results = mutableListOf<Map<String, Any?>>()
    if (needle.isEmpty() && kind == "all" && since <= 0.0) return results
    walkStorage(storageRoots()) { file ->
      val matches = (needle.isEmpty() || foldText(file.name).contains(needle)) &&
        (kind == "all" || kindOfFile(file) == kind) &&
        (since <= 0.0 || file.lastModified() >= since.toLong())
      if (matches) results.add(entryOf(file))
      results.size < limit
    }
    return results
  }

  private fun hashOf(file: File): String? = try {
    val digest = MessageDigest.getInstance("SHA-1")
    file.inputStream().use { input ->
      val buffer = ByteArray(65536)
      while (true) {
        val read = input.read(buffer)
        if (read < 0) break
        digest.update(buffer, 0, read)
      }
    }
    digest.digest().joinToString("") { "%02x".format(it) }
  } catch (e: Exception) {
    null
  }

  // Ficheiros grandes, antigos e repetidos (mesmo conteúdo, confirmado pelo SHA-1), para libertar espaço.
  private fun analyzeStorage(): Map<String, Any?> {
    val largeLimit = 50L * 1024 * 1024
    val oldMinimum = 5L * 1024 * 1024
    val duplicateMinimum = 100L * 1024
    val duplicateMaximum = 500L * 1024 * 1024
    val hashBudget = 4L * 1024 * 1024 * 1024
    val yearAgo = System.currentTimeMillis() - 365L * 24 * 60 * 60 * 1000

    val large = mutableListOf<File>()
    val old = mutableListOf<File>()
    val bySize = HashMap<Long, MutableList<File>>()
    var scanned = 0

    walkStorage(storageRoots()) { file ->
      if (file.isFile) {
        scanned++
        val size = file.length()
        if (size >= largeLimit) large.add(file)
        if (size >= oldMinimum && file.lastModified() in 1 until yearAgo) old.add(file)
        if (size in duplicateMinimum..duplicateMaximum) bySize.getOrPut(size) { mutableListOf() }.add(file)
      }
      true
    }

    val groups = mutableListOf<List<File>>()
    var hashed = 0L
    for ((size, files) in bySize) {
      if (files.size < 2) continue
      val byHash = HashMap<String, MutableList<File>>()
      for (file in files) {
        if (hashed + size > hashBudget) break
        val hash = hashOf(file) ?: continue
        hashed += size
        byHash.getOrPut(hash) { mutableListOf() }.add(file)
      }
      byHash.values.filter { it.size >= 2 }.forEach { groups.add(it.sortedBy { f -> f.lastModified() }) }
    }

    return mapOf(
      "scanned" to scanned,
      "large" to large.sortedByDescending { it.length() }.take(60).map { entryOf(it) },
      "old" to old.sortedByDescending { it.length() }.take(60).map { entryOf(it) },
      "duplicates" to groups
        .sortedByDescending { it[0].length() * (it.size - 1) }
        .take(40)
        .map { group -> group.map { entryOf(it) } }
    )
  }

}

class StorageException(message: String) : CodedException(message)
