package com.reelguard.importer

import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.security.MessageDigest

class ReelGuardImporterModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("ReelGuardImporter")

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

