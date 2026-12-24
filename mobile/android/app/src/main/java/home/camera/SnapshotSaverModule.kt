package home.camera

import android.content.ContentValues
import android.graphics.Bitmap
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore.Images.Media
import android.view.PixelCopy
import android.view.SurfaceView
import android.view.View
import android.view.ViewGroup
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.UIManagerHelper
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException

class SnapshotSaverModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val writer = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())

    override fun getName() = "SnapshotSaver"

    @ReactMethod
    fun save(viewTag: Int, promise: Promise) {
        main.post {
            try {
                val view = UIManagerHelper.getUIManagerForReactTag(context, viewTag)?.resolveView(viewTag)
                val surface = checkNotNull(findSurface(view))
                check(surface.holder.surface.isValid && surface.width > 0 && surface.height > 0)
                capture(surface, promise)
            } catch (error: Exception) {
                promise.reject("snapshot", error)
            }
        }
    }

    private fun findSurface(view: View?): SurfaceView? = when (view) {
        is SurfaceView -> view
        is ViewGroup -> (0 until view.childCount).firstNotNullOfOrNull { findSurface(view.getChildAt(it)) }
        else -> null
    }

    private fun capture(surface: SurfaceView, promise: Promise) {
        val frame = Bitmap.createBitmap(surface.width, surface.height, Bitmap.Config.ARGB_8888)
        try {
            PixelCopy.request(surface, frame, { result ->
                if (result != PixelCopy.SUCCESS) {
                    frame.recycle()
                    promise.reject("snapshot", "Video frame unavailable")
                } else {
                    try {
                        writer.execute { saveFrame(frame, promise) }
                    } catch (error: RejectedExecutionException) {
                        frame.recycle()
                        promise.reject("snapshot", error)
                    }
                }
            }, main)
        } catch (error: IllegalArgumentException) {
            frame.recycle()
            throw error
        }
    }

    private fun saveFrame(frame: Bitmap, promise: Promise) {
        try {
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
            promise.resolve(null)
        } catch (error: Exception) {
            promise.reject("snapshot", error)
        } finally {
            frame.recycle()
        }
    }

    override fun invalidate() {
        writer.shutdown()
        super.invalidate()
    }
}
