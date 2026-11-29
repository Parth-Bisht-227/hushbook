// Firebase bootstrap: app → App Check → AI Logic.
// The web config below is public by design (it identifies the project; it is not a secret).
// Abuse protection comes from App Check, which every AI Logic request must pass.
import { initializeApp } from 'firebase/app'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { getAI, GoogleAIBackend } from 'firebase/ai'

const firebaseConfig = {
  apiKey: 'AIzaSyBaLC9u3Xl6dbO47IzWpmgFncRCwmjUz7Y',
  authDomain: 'hushbook-hybrid.firebaseapp.com',
  projectId: 'hushbook-hybrid',
  storageBucket: 'hushbook-hybrid.firebasestorage.app',
  messagingSenderId: '843139616549',
  appId: '1:843139616549:web:27bee40c6a008e595294cc',
}

export const app = initializeApp(firebaseConfig)

// Local dev: use a debug token (loaded from gitignored .env.local; `true` makes the SDK print a new one).
if (import.meta.env.DEV) {
  ;(self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN =
    import.meta.env.VITE_APPCHECK_DEBUG_TOKEN || true
  // The SDK always console.logs the debug token in debug mode. When ours comes from .env.local,
  // hide that one line so the token never shows up in screenshots or shared console logs.
  if (import.meta.env.VITE_APPCHECK_DEBUG_TOKEN) {
    const log = console.log
    console.log = (...args: unknown[]) => {
      if (typeof args[0] === 'string' && args[0].startsWith('Firebase App Check debug token')) return
      log(...args)
    }
  }
}

// reCAPTCHA Enterprise (Fraud Defense) site key: public like the config above, and only valid on
// hushbook.web.app, hushbook.firebaseapp.com and localhost.
const RECAPTCHA_SITE_KEY = '6LdEtTguAAAAAL9mL-h29qTIAehHW5-z8QtUcfh-'

export const appCheck = initializeAppCheck(app, {
  provider: new ReCaptchaEnterpriseProvider(import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY || RECAPTCHA_SITE_KEY),
  isTokenAutoRefreshEnabled: true,
})

// Gemini Developer API backend; limited-use tokens give replay protection on protected models.
export const ai = getAI(app, {
  backend: new GoogleAIBackend(),
  useLimitedUseAppCheckTokens: true,
})
