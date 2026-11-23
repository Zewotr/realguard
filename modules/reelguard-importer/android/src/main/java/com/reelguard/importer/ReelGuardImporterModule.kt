package com.reelguard.importer

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.DocumentsContract
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.security.MessageDigest

class ReelGuardImporterModule : Module() {
    private val videoExtensions = setOf("mp4", "mkv", "avi", "mov", "webm", "flv", "m4v", "ts", "3gp")

    override fun definition() = ModuleDefinition {
        Name("ReelGuardImporter")

        Function("getVideoDurationMs") { uriOrPath: String ->
            val context = appContext.reactContext ?: return@Function 0L
            val retriever = android.media.MediaMetadataRetriever()
            try {
                if (uriOrPath.startsWith("content://")) {
                    retriever.setDataSource(context, Uri.parse(uriOrPath))
                } else {
                    var path = uriOrPath
                    if (path.startsWith("file://")) {
                        path = Uri.parse(path).path ?: path
                    }
                    retriever.setDataSource(path)
                }
                val durStr = retriever.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_DURATION)
                durStr?.toLongOrNull() ?: 0L
            } catch (e: Exception) {
                0L
            } finally {
                try { retriever.release() } catch (ignored: Exception) {}
            }
        }

        Function("takePersistablePermission") { uriString: String ->
            val context = appContext.reactContext ?: return@Function false
            try {
                val uri = Uri.parse(uriString)
                val takeFlags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                context.contentResolver.takePersistableUriPermission(uri, takeFlags)
                true
            } catch (e: Exception) {
                // If write permission is not supported, try read-only
                try {
                    val uri = Uri.parse(uriString)
                    context.contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    true
                } catch (e2: Exception) {
                    false
                }
            }
        }

        AsyncFunction("scanFolderForVideos") { folderPathOrUri: String ->
            val results = mutableListOf<Map<String, Any>>()
            val context = appContext.reactContext ?: return@AsyncFunction results

            if (folderPathOrUri.startsWith("content://")) {
                // Scan Android SAF Document Tree
                try {
                    val treeUri = Uri.parse(folderPathOrUri)
                    val documentId = DocumentsContract.getTreeDocumentId(treeUri)
                    val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, documentId)

                    val projection = arrayOf(
                        DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                        DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                        DocumentsContract.Document.COLUMN_MIME_TYPE,
                        DocumentsContract.Document.COLUMN_SIZE
                    )

                    context.contentResolver.query(childrenUri, projection, null, null, null)?.use { cursor ->
                        val idIdx = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
                        val nameIdx = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
                        val mimeIdx = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_MIME_TYPE)
                        val sizeIdx = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_SIZE)

                        while (cursor.moveToNext()) {
                            val childId = cursor.getString(idIdx)
                            val name = cursor.getString(nameIdx) ?: "video.mp4"
                            val mime = cursor.getString(mimeIdx) ?: "video/mp4"
                            val size = cursor.getLong(sizeIdx)
                            val ext = name.substringAfterLast('.', "").lowercase()

                            if (mime.startsWith("video/") || videoExtensions.contains(ext)) {
                                val fileUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, childId)
                                var durMs = 0L
                                try {
                                    val retriever = android.media.MediaMetadataRetriever()
                                    retriever.setDataSource(context, fileUri)
                                    val durStr = retriever.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_DURATION)
                                    durMs = durStr?.toLongOrNull() ?: 0L
                                    retriever.release()
                                } catch (ignored: Exception) {}

                                // If video duration is less than 20 min (1,200,000 ms), skip!
                                if (durMs in 1 until 1200000L) {
                                    continue
                                }

                                results.add(mapOf(
                                    "uri" to fileUri.toString(),
                                    "name" to name,
                                    "size" to size.toDouble(),
                                    "mimeType" to mime,
                                    "durationMs" to durMs.toDouble()
                                ))
                            }
                        }
                    }
                } catch (e: Exception) {
                    println("Error scanning SAF tree: ${e.message}")
                }
            } else {
                // Scan Filesystem Directory
                try {
                    var cleanPath = folderPathOrUri
                    if (cleanPath.startsWith("file://")) {
                        cleanPath = Uri.parse(cleanPath).path ?: cleanPath
                    }

                    val dir = File(cleanPath)
                    if (dir.exists() && dir.isDirectory) {
                        dir.walkTopDown().maxDepth(3).forEach { file ->
                            if (file.isFile) {
                                val ext = file.extension.lowercase()
                                if (videoExtensions.contains(ext)) {
                                    var durMs = 0L
                                    try {
                                        val retriever = android.media.MediaMetadataRetriever()
                                        retriever.setDataSource(file.absolutePath)
                                        val durStr = retriever.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_DURATION)
                                        durMs = durStr?.toLongOrNull() ?: 0L
                                        retriever.release()
                                    } catch (ignored: Exception) {}

                                    // If video duration is less than 20 min (1,200,000 ms), skip!
                                    if (durMs in 1 until 1200000L) {
                                        return@forEach
                                    }

                                    results.add(mapOf(
                                        "uri" to "file://${file.absolutePath}",
                                        "name" to file.name,
                                        "size" to file.length().toDouble(),
                                        "mimeType" to "video/$ext",
                                        "durationMs" to durMs.toDouble()
                                    ))
                                }
                            }
                        }
                    }
                } catch (e: Exception) {
                    println("Error scanning directory path: ${e.message}")
                }
            }

            results
        }

        Function("deleteFileOrUri") { uriString: String ->
            val context = appContext.reactContext ?: return@Function false
            try {
                if (uriString.startsWith("content://")) {
                    val uri = Uri.parse(uriString)
                    DocumentsContract.deleteDocument(context.contentResolver, uri)
                } else {
                    var path = uriString
                    if (path.startsWith("file://")) {
                        path = Uri.parse(path).path ?: path
                    }
                    val file = File(path)
                    if (file.exists()) {
                        file.delete()
                    } else {
                        false
                    }
                }
            } catch (e: Exception) {
                false
            }
        }

        AsyncFunction("copyToPrivateStorage") { contentUriString: String, destinationFilename: String ->
            val context = appContext.reactContext 
                ?: throw IllegalStateException("React application context is null")
            val contentResolver = context.contentResolver
                ?: throw IllegalStateException("ContentResolver is null")

            val uri = Uri.parse(contentUriString)
            val mediaDir = File(context.filesDir, "media")
            if (!mediaDir.exists()) {
                mediaDir.mkdirs()
            }

            val destFile = File(mediaDir, destinationFilename)
            if (destFile.exists()) {
                destFile.delete()
            }

            val digest = MessageDigest.getInstance("SHA-256")
            val buffer = ByteArray(64 * 1024) // 64 KB buffer
            var totalBytesCopied: Long = 0

            try {
                contentResolver.openInputStream(uri).use { inputStream ->
                    if (inputStream == null) {
                        throw IOException("Could not open input stream for URI: $contentUriString")
                    }

                    FileOutputStream(destFile).use { outputStream ->
                        var bytesRead: Int
                        while (inputStream.read(buffer).also { bytesRead = it } != -1) {
                            digest.update(buffer, 0, bytesRead)
                            outputStream.write(buffer, 0, bytesRead)
                            totalBytesCopied += bytesRead
                        }
                        outputStream.flush()
                    }
                }
            } catch (e: Exception) {
                if (destFile.exists()) {
                    destFile.delete()
                }
                throw IOException("Streaming copy failed: ${e.message}", e)
            }

            val hashBytes = digest.digest()
            val hexString = hashBytes.joinToString("") { "%02x".format(it) }
            val mimeType = contentResolver.getType(uri) ?: "video/mp4"

            mapOf(
                "relativePath" to "media/$destinationFilename",
                "byteSize" to totalBytesCopied.toDouble(),
                "sha256" to hexString,
                "mimeType" to mimeType
            )
        }

        Function("getAvailableStorageBytes") {
            val context = appContext.reactContext
            val filesDir = context?.filesDir ?: File("/")
            filesDir.usableSpace.toDouble()
        }
    }
}

