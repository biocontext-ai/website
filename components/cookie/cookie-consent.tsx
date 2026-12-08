"use client"
import { useSearchParams } from "next/navigation"
import { useEffect } from "react"
import * as CookieConsent from "vanilla-cookieconsent"
import pluginConfig from "./cookie-consent-config"

import "vanilla-cookieconsent/dist/cookieconsent.css"

const updatedConfig = {
  ...pluginConfig,
  ...{
    language: {
      default: "en",

      translations: pluginConfig.language.translations,
    },
  },
}

const CookieConsentComponent = () => {
  const searchParams = useSearchParams()

  useEffect(() => {
    if (searchParams.get("noCookieConsent")) {
      CookieConsent.hide()
    } else {
      void CookieConsent.run(updatedConfig)
    }
  }, [searchParams])

  return <></>
}

export default CookieConsentComponent
