package expo.modules.image.events

import android.graphics.drawable.Drawable
import com.bumptech.glide.load.engine.GlideException
import com.bumptech.glide.request.target.CustomTarget
import com.bumptech.glide.request.transition.Transition
import expo.modules.image.ExpoImageViewWrapper
import java.lang.ref.WeakReference
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowLog

@RunWith(RobolectricTestRunner::class)
@Config(manifest = Config.NONE, sdk = [28])
class GlideRequestListenerPrivacyTest {
  @Test
  fun imageFailureDoesNotLogPrivateSourceOrExceptionDetails() {
    ShadowLog.clear()
    val privateSource = "https://files.example.test/private-child.jpg?token=synthetic-secret"
    val exception = GlideException("private-parent@example.test $privateSource")
    val listener = GlideRequestListener(WeakReference<ExpoImageViewWrapper>(null))
    val target = object : CustomTarget<Drawable>() {
      override fun onResourceReady(resource: Drawable, transition: Transition<in Drawable>?) {}
      override fun onLoadCleared(placeholder: Drawable?) {}
    }
    assertFalse(listener.onLoadFailed(exception, privateSource, target, true))
    val logs = ShadowLog.getLogsForTag("ExpoImage")
    assertTrue("Keep an operational failure event", logs.isNotEmpty())
    logs.forEach { entry ->
      val diagnostic = entry.msg + (entry.throwable?.stackTraceToString() ?: "")
      assertFalse("Private image details reached Logcat", diagnostic.contains("private-") || diagnostic.contains("synthetic-secret"))
    }
  }
}
