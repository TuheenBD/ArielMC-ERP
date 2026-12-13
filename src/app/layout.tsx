import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ServiceWorkerRegistrar } from "@/components/ServiceWorkerRegistrar";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1F3A2E" },
    { media: "(prefers-color-scheme: dark)", color: "#091510" },
  ],
};

export const metadata: Metadata = {
  title: "ArielMC™ Enterprise Resource Planning System | Global Sourcing & Supply Chain",
  description: "ArielMC™ Enterprise Resource Planning System — © Ariel Marketing & Communications Limited | All Right Reserve",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "ArielMC™ ERP",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/favicon.ico?v=arielmc4", sizes: "any" },
      { url: "/icons/erp-192.png?v=arielmc4", type: "image/png", sizes: "192x192" },
      { url: "/icons/erp-512.png?v=arielmc4", type: "image/png", sizes: "512x512" },
    ],
    apple: [
      { url: "/icons/erp-180.png?v=arielmc4", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/favicon.ico?v=arielmc4",
  },
};

const THEME_AND_MODE_INIT_SCRIPT = `(function(){try{var d=document.documentElement;var cm=(document.cookie.match(/(?:^|; )arielmc_shared_mode=([^;]+)/)||[])[1];var sm=localStorage.getItem('arielmc_erp_appearance_mode');var cand=(cm&&decodeURIComponent(cm))||sm;var mode=(cand==='light'||cand==='dark'||cand==='system')?cand:'light';var eff=(mode==='dark'||mode==='light')?mode:(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');d.setAttribute('data-mode',eff);d.classList.toggle('dark',eff==='dark');d.classList.toggle('light',eff==='light');d.style.colorScheme=eff;var ct=(document.cookie.match(/(?:^|; )arielmc_shared_theme=([^;]+)/)||[])[1];var st=localStorage.getItem('arielmc_erp_theme');var theme=(ct&&decodeURIComponent(ct))||st||'crm-green';d.setAttribute('data-theme',theme);}catch(e){}})();`;

const PWA_LOCK_INIT_SCRIPT = `(function(){try{if(window.self!==window.top)return;var standalone=Boolean(window.navigator&&window.navigator.standalone)||(window.matchMedia&&(window.matchMedia('(display-mode: standalone)').matches||window.matchMedia('(display-mode: fullscreen)').matches));if(!standalone)return;var path=window.location.pathname||'';if(path==='/login'||path.indexOf('/login/')===0)return;var pwaLocked=sessionStorage.getItem('arielmc_erp_locked_v1');if(!pwaLocked||pwaLocked==='1'){document.documentElement.dataset.pwaLocked='1';sessionStorage.setItem('arielmc_erp_locked_v1','1');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_AND_MODE_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: PWA_LOCK_INIT_SCRIPT }} />
        <meta name="mobile-web-app-capable" content="yes" />
        {/* Microsoft Clarity */}
        <script
          type="text/javascript"
          dangerouslySetInnerHTML={{
            __html: `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "zi6ykgppc0");`,
          }}
        />
        <link rel="icon" href="/favicon.ico?v=arielmc4" sizes="any" />
        <link rel="icon" type="image/png" sizes="192x192" href="/icons/erp-192.png?v=arielmc4" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/erp-180.png?v=arielmc4" />
        <link rel="shortcut icon" href="/favicon.ico?v=arielmc4" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700;800&family=Open+Sans:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-full lg:h-full overflow-x-hidden lg:overflow-hidden flex flex-col bg-[var(--background)] text-[var(--foreground)] antialiased selection:bg-[#C9A86A] selection:text-[#1F3A2E]"
      >
        <ServiceWorkerRegistrar />
        {children}
      </body>
    </html>
  );
}
