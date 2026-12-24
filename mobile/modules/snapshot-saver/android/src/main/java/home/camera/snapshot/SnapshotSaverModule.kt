package home.camera.snapshot

import android.content.ContentValues
import android.graphics.Bitmap
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore.Images.Media
import android.view.PixelCopy
import android.view.SurfaceView
import android.view.View
import android.view.ViewGroup
import com.facebook.react.bridge.ReactContext
import com.facebook.react.uimanager.UIManagerHelper
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlin.coroutines.resumeWithException

class SnapshotSaverModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("SnapshotSaver")

        AsyncFunction("save") Coroutine { viewTag: Int ->
            val context = checkNotNull(appContext.reactContext as? ReactContext)
            val frame = withContext(Dispatchers.Main.immediate) {
                val view = UIManagerHelper.getUIManagerForReactTag(context, viewTag)?.resolveView(viewTag)
                capture(checkNotNull(findSurface(view)))
            }
            try {
                withContext(Dispatchers.IO) {
                    // MediaStore inserts app-owned photos on Android 10+ without library permissions.
                    val resolver = context.contentResolver
                    val values = ContentValues().apply {
                        put(Media.DISPLAY_NAME, "Camera-${System.currentTimeMillis()}.jpg")
                        put(Media.MIME_TYPE, "image/jpeg")
                        put(Media.RELATIVE_PATH, "Pictures/SecurityCamera")
                        put(Media.IS_PENDING, 1)
                    }
                    val uri = checkNotNull(resolver.insert(Media.EXTERNAL_CONTENT_URI, values))
                    try {
                        checkNotNull(resolver.openOutputStream(uri)).use { output ->
                            check(frame.compress(Bitmap.CompressFormat.JPEG, 92, output))
                        }
                        values.clear()
                        values.put(Media.IS_PENDING, 0)
                        check(resolver.update(uri, values, null, null) == 1)
                    } catch (error: Exception) {
                        resolver.delete(uri, null, null)
                        throw error
                    }
                }
            } finally {
                frame.recycle()
            }
        }
    }

    private fun findSurface(view: View?): SurfaceView? = when (view) {
        is SurfaceView -> view
        is ViewGroup -> (0 until view.childCount).firstNotNullOfOrNull { findSurface(view.getChildAt(it)) }
        else -> null
    }

    private suspend fun capture(surface: SurfaceView): Bitmap = suspendCancellableCoroutine { result ->
        if (!surface.holder.surface.isValid || surface.width <= 0 || surface.height <= 0) {
            result.resumeWithException(IllegalStateException("Video frame unavailable"))
            return@suspendCancellableCoroutine
        }
        val bitmap = Bitmap.createBitmap(surface.width, surface.height, Bitmap.Config.ARGB_8888)
        try {
            PixelCopy.request(surface, bitmap, { code ->
                if (code == PixelCopy.SUCCESS) {
                    result.resume(bitmap) { _, frame, _ -> frame.recycle() }
                } else {
                    bitmap.recycle()
                    result.resumeWithException(IllegalStateException("Video frame unavailable ($code)"))
                }
            }, Handler(Looper.getMainLooper()))
        } catch (error: IllegalArgumentException) {
            bitmap.recycle()
            result.resumeWithException(error)
        }
    }
}
