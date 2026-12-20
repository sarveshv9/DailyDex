import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";
import { themeTokens } from "../constants/themeTokens";

export default function Root({ children }: PropsWithChildren) {
    const lightBg = themeTokens.colors.gray[50];
    const darkBg = themeTokens.colors.gray[950];

    return (
        <html lang="en">
            <head>
                <meta charSet="utf-8" />
                <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
                <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />
                <meta name="theme-color" content={darkBg} media="(prefers-color-scheme: dark)" />
                <meta name="theme-color" content={lightBg} media="(prefers-color-scheme: light)" />

                {/*
                  Disable body scrolling on web. This makes ScrollView components work closer to how they do on native.
                  However, body scrolling is often nice to have for mobile web. If you want to enable it, remove this line.
                */}
                <ScrollViewStyleReset />

                {/* Force full-screen coverage on mobile browsers including safe areas */}
                <style dangerouslySetInnerHTML={{ __html: `
                  html, body {
                    background-color: ${lightBg};
                    margin: 0;
                    padding: 0;
                    overflow: hidden;
                    width: 100%;
                    height: 100%;
                  }
                  @media (prefers-color-scheme: dark) {
                    html, body {
                      background-color: ${darkBg};
                    }
                  }
                  #root {
                    display: flex;
                    flex-direction: column;
                    width: 100%;
                    height: 100%;
                    overflow: hidden;
                  }
                  @supports (height: 100dvh) {
                    html, body, #root {
                      height: 100dvh !important;
                      min-height: 100dvh !important;
                    }
                  }
                  @supports (padding-bottom: env(safe-area-inset-bottom)) {
                    body {
                      padding-bottom: 0 !important;
                    }
                    #root {
                      padding-bottom: env(safe-area-inset-bottom);
                      box-sizing: border-box;
                    }
                  }
                `}} />
            </head>
            <body>{children}</body>
        </html>
    );
}
