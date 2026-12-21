package expo.modules.omniastorage

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.FileObserver
import android.os.StatFs
import android.os.storage.StorageManager
import android.provider.Settings
import android.webkit.MimeTypeMap
import androidx.core.content.FileProvider
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

/** Acesso ao armazenamento real do Android: pastas e ficheiros do telefone, sem cópias nem dados fictícios. */
class OmniaStorageModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val observers = mutableMapOf<String, FileObserver>()

  override fun definition() = ModuleDefinition {
    Name("OmniaStorage")

    Events("onChange")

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

    Function("openFile") { path: String, mime: String? -> openFile(path, mime) }

    Function("shareFiles") { paths: List<String>, mime: String? -> shareFiles(paths, mime) }

    OnDestroy {
      observers.values.forEach { it.stopWatching() }
      observers.clear()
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
    val files = dir.listFiles() ?: throw StorageException("A Omnia não tem permissão para ler esta pasta.")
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

  // Avisa a Omnia quando algo muda dentro da pasta, seja pela Omnia ou por outra aplicação.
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

  // ---- Alterações ao armazenamento real: o gestor de ficheiros do telefone vê o mesmo que a Omnia. ----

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
    if (!destDir.canWrite()) throw StorageException("A Omnia não pode escrever nesta pasta.")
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
}

class StorageException(message: String) : CodedException(message)
