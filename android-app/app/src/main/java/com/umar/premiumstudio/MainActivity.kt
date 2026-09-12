package com.umar.premiumstudio

import android.annotation.SuppressLint
import android.content.Intent
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback

@Suppress("SpellCheckingInspection", "DEPRECATION")
class MainActivity : ComponentActivity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            loadsImagesAutomatically = true
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
        }

        webView.webChromeClient = WebChromeClient()

        webView.webViewClient = object : WebViewClient() {

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {

                val uri = request.url
                val scheme = uri.scheme?.lowercase()
                val host = uri.host?.lowercase()

                // WhatsApp links
                val isWhatsApp =
                    scheme == "whatsapp" ||
                            host == "wa.me" ||
                            host == "api.whatsapp.com"

                if (isWhatsApp) {
                    try {
                        startActivity(
                            Intent(
                                Intent.ACTION_VIEW,
                                uri
                            )
                        )
                        return true
                    } catch (_: Exception) {
                        return false
                    }
                }

                // Phone and Email links
                if (scheme == "tel" || scheme == "mailto") {
                    try {
                        startActivity(
                            Intent(
                                Intent.ACTION_VIEW,
                                uri
                            )
                        )
                        return true
                    } catch (_: Exception) {
                        return false
                    }
                }

                return false
            }
        }

        // Live website
        webView.loadUrl(
            "https://sk-maaz243.github.io/UMAR-PREMIUM-STUDIO/"
        )

        setContentView(webView)

        // Android back button
        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {

                override fun handleOnBackPressed() {
                    if (webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        finish()
                    }
                }
            }
        )
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}