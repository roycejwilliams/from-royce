import { Html, Head, Main, NextScript } from "next/document";

// Runs before first paint: lets CSS tell "JavaScript will animate this" apart from
// "no JavaScript", so content is only ever hidden when a script will reveal it.
const markJs = "document.documentElement.classList.add('js')";

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <script dangerouslySetInnerHTML={{ __html: markJs }} />
        {/* The body face every page renders above the fold (only the 400 weight is used).
            Cylburn is preloaded by Nav, so the splash page, which has no Cylburn text, skips it. */}
        <link rel="preload" href="/Fonts/AnonymousProMinus.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
