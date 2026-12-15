import { WallPage } from "@/components/wall/WallPage";
import { getPoemBySlug, type Poem } from "@/data/poems";
import {
  useRouter,
  useNavigate,
  useRouterState,
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { QuietState } from "@/components/wall/QuietState";
import appCss from "../styles.css?url";

/** Same host guard the injector uses for og:image. Vercel system hosts are rejected. */
function publicAppHost(hostHeader: string | undefined): string {
  const host = String(hostHeader ?? "")
    .split(",")[0]
    .trim()
    .split(":")[0]
    .toLowerCase();
  if (!host || !/^[a-z0-9.-]+$/.test(host) || !host.includes(".")) return "";
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return "";
  if (
    host === "vercel.app" ||
    host.endsWith(".vercel.app") ||
    host === "vercel.com" ||
    host.endsWith(".vercel.com")
  ) {
    return "";
  }
  return host;
}

function shareHost(): string {
  return publicAppHost(import.meta.env.VITE_PUBLIC_HOSTNAME);
}

export const Route = createRootRoute({
  head: () => {
    const host = shareHost();
    const xBanner = host ? `https://${host}/x-banner.jpg` : "";
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: "Paper Trail" },
        {
          name: "description",
          content:
            "Paper Trail, poems by Shreeraj Narwade. Drag the space to explore. Select a note to read.",
        },
        { name: "theme-color", content: "#faf7ef" },
        ...(xBanner ? [{ property: "x:game:image", content: xBanner }] : []),
      ],
      links: [
        { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
        { rel: "stylesheet", href: appCss },
        {
          rel: "preload",
          as: "font",
          href: "/type/SourceSerif4-Regular.woff2",
          type: "font/woff2",
          crossOrigin: "anonymous",
        },
        {
          rel: "preload",
          as: "font",
          href: "/type/Inter.woff2",
          type: "font/woff2",
          crossOrigin: "anonymous",
        },
        { rel: "manifest", href: "/__grok/manifest.webmanifest" },
        { rel: "apple-touch-icon", href: "/__grok/icon-180.png" },
      ],
    };
  },
  component: RootComponent,
  notFoundComponent: NotFound,
});

function RootComponent() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <Collection />
        <Scripts />
      </body>
    </html>
  );
}

function NotFound() {
  return (
    <QuietState
      layout="page"
      title="This page is quiet"
      body="That poem is not on the wall, or the address drifted."
      actionLabel="Return to the wall"
      onAction={() => {
        window.location.assign("/");
      }}
    />
  );
}

declare module "@tanstack/react-router" {
  interface HistoryState {
    paperOrigin?: boolean;
  }
}

// Keep one wall mounted across both routes. Its camera, search, drag history
// and the reader's source element must survive back and forward navigation.
function Collection() {
  const location = useRouterState({ select: (s) => s.location });
  const navigate = useNavigate(),
    router = useRouter();
  const slug = location.pathname.match(/^\/poem\/([^/]+)\/?$/)?.[1];
  const poem = slug ? getPoemBySlug(slug) : undefined;
  if (location.pathname !== "/" && !poem) return <Outlet />;
  const search = Object.fromEntries(new URLSearchParams(location.searchStr));
  return (
    <WallPage
      poem={poem}
      mood={search.mood || ""}
      setMood={(m: string) => {
        void navigate({ to: "/", search: m ? { mood: m } : {} });
      }}
      open={(p: Poem) => {
        void navigate({
          to: "/poem/$slug",
          params: { slug: p.slug },
          search,
          state: { paperOrigin: true },
        });
      }}
      close={() => {
        if (location.state.paperOrigin) router.history.back();
        else void navigate({ to: "/", search, replace: true });
      }}
    />
  );
}
