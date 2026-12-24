package home.camera

import android.content.Context
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import okhttp3.Call
import okhttp3.Callback
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

class CameraDeviceModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val preferences = context.getSharedPreferences("camera", Context.MODE_PRIVATE)
    private val requests = ConcurrentHashMap<Int, Call>()
    private val http = OkHttpClient.Builder()
        .followRedirects(false)
        .followSslRedirects(false)
        .callTimeout(10, TimeUnit.SECONDS)
        .build()

    override fun getName() = "CameraDevice"

    @ReactMethod
    fun getItemAsync(key: String, promise: Promise) {
        promise.resolve(preferences.getString(key, null))
    }

    @ReactMethod
    fun setItemAsync(key: String, value: String, promise: Promise) {
        if (preferences.edit().putString(key, value).commit()) {
            promise.resolve(null)
        } else {
            promise.reject("settings", "Could not save camera settings")
        }
    }

    @ReactMethod
    fun request(id: Int, address: String, method: String, body: String?, promise: Promise) {
        try {
            val url = address.toHttpUrl()
            require(url.isHttps && url.username.isEmpty() && url.password.isEmpty())
            val requestBody = when (method) {
                "GET", "DELETE" -> null
                "POST" -> requireNotNull(body).toRequestBody("application/sdp".toMediaType())
                else -> throw IllegalArgumentException("Invalid camera request")
            }
            val call = http.newCall(Request.Builder().url(url).method(method, requestBody).build())
            requests[id] = call
            call.enqueue(object : Callback {
                override fun onFailure(call: Call, error: IOException) {
                    requests.remove(id)
                    promise.reject("camera_request", error)
                }

                override fun onResponse(call: Call, response: Response) {
                    try {
                        response.use {
                            if (it.isRedirect) throw IOException("Camera redirects are disabled")
                            val result = Arguments.createMap().apply {
                                putInt("status", it.code)
                                putString("location", it.header("Location"))
                                putString("body", it.body?.string().orEmpty())
                            }
                            promise.resolve(result)
                        }
                    } catch (error: IOException) {
                        promise.reject("camera_request", error)
                    } finally {
                        requests.remove(id)
                    }
                }
            })
        } catch (error: IllegalArgumentException) {
            promise.reject("camera_request", error)
        }
    }

    @ReactMethod
    fun cancel(id: Int) {
        requests.remove(id)?.cancel()
    }

    override fun invalidate() {
        requests.values.forEach { it.cancel() }
        requests.clear()
        super.invalidate()
    }
}
