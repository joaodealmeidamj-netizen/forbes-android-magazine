package expo.modules.omniastorage

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.FileObserver
import android.os.StatFs
import android.os.storage.StorageManager
import android.provider.Settings
import android.webkit.MimeTypeMap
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
}

class StorageException(message: String) : CodedException(message)
