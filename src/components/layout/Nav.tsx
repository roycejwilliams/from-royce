import React, { useEffect, useState } from "react";
import Head from "next/head";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import MobileMenu from "../mobileMenu";

const LINKS = [
  { href: "/portfolio", letter: "H", rest: "ome", label: "Home" },
  { href: "/blog", letter: "E", rest: "thos", label: "Ethos" },
  { href: "/work", letter: "W", rest: "ork", label: "Work" },
];

function Nav() {
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const router = useRouter();

  const toggleMenu = () => setMenu((prev) => !prev);
  const isActive = (href: string) => router.pathname.startsWith(href);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // iOS-safe scroll lock
  useEffect(() => {
    if (menu) {
      const scrollY = window.scrollY;
      document.body.style.overflow = "hidden";
      document.body.style.position = "fixed";
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = "100%";
    } else {
      const scrollY = parseInt(document.body.style.top || "0") * -1;
      document.body.style.overflow = "";
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.width = "";
      window.scrollTo(0, scrollY);
    }
    return () => {
      const scrollY = parseInt(document.body.style.top || "0") * -1;
      document.body.style.overflow = "";
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.width = "";
      window.scrollTo(0, scrollY);
    };
  }, [menu]);

  return (
    // The bar keeps one layout size (py-5 + 55px logo + 1px border = 96px). The scrolled look
    // (67px bar, 42px logo) is drawn with transforms only: the background layer
    // slides up 29px and the content moves up 14.5px, so scrolling past the
    // threshold never re-lays out the page. pointer-events-none lets clicks
    // through the transparent band below the shrunken bar.
    <nav className="xl:px-24 px-8 w-full flex justify-between items-center sticky top-0 z-50 py-5 border-b border-transparent pointer-events-none">
      <Head>
        {/* Nav letters (and most page headings) use Cylburn above the fold. */}
        <link key="preload-cylburn" rel="preload" href="/Fonts/Cylburn.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </Head>
      <div
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 -bottom-px -z-10 border-b border-black/8 transition-[transform,background-color] duration-500 ${
          scrolled ? "-translate-y-[29px] bg-[#f0ebe5]/80 backdrop-blur-md" : "bg-transparent"
        }`}
      />

      {/* Logo */}
      <Link
        href="/portfolio"
        className={`z-40 group pointer-events-auto transition-transform duration-500 ${
          scrolled ? "-translate-y-[14.5px]" : ""
        }`}
      >
        <Image
          src="/images/from-royce-white.png"
          alt="from royce logo"
          width={55}
          height={55}
          priority
          className={`w-[55px] h-[55px] object-contain invert ease-in-out transition-[transform,opacity] duration-300 group-hover:opacity-50 ${
            scrolled ? "scale-[0.7636]" : ""
          }`}
        />
      </Link>

      {/* Desktop links */}
      <ul
        className={`xl:flex gap-x-10 hidden list-none p-0 m-0 z-50 items-center pointer-events-auto transition-transform duration-500 ${
          scrolled ? "-translate-y-[14.5px]" : ""
        }`}
      >
        {LINKS.map(({ href, letter, rest }) => {
          const active = isActive(href);
          return (
            <li key={href} className="relative flex flex-col items-center">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex gap-x-1.5 items-center tracking-[0.22em] font-anonymous uppercase text-[9px] transition-colors duration-200 group ${
                  active ? "text-black/80" : "text-black/40 hover:text-black/70"
                }`}
              >
                <span
                  className={`font-cylburn text-xl italic leading-none transition-colors duration-200 ${
                    active ? "text-black/80" : "group-hover:text-black/70"
                  }`}
                >
                  {letter}
                </span>
                {rest}
              </Link>
              <span
                aria-hidden="true"
                className={`mt-1 w-[3px] h-[3px] rounded-full bg-black/50 transition-all duration-300 ${
                  active ? "opacity-100 scale-100" : "opacity-0 scale-0"
                }`}
              />
            </li>
          );
        })}
      </ul>

      {/* Section progress dots */}
      <div
        className={`absolute bottom-0 left-8 xl:left-24 right-8 xl:right-24 flex justify-between items-center transition-all duration-300 ${
          scrolled
            ? "opacity-0 pointer-events-none translate-y-1"
            : "opacity-100"
        }`}
      ></div>

      {/* display: contents keeps MobileMenu's elements as the nav's own flex items;
          only its toggle button shifts, never the fixed full-screen menu. */}
      <div
        className={`contents pointer-events-auto [&>button]:transition-transform [&>button]:duration-500 ${
          scrolled ? "[&>button]:-translate-y-[14.5px]" : ""
        }`}
      >
        <MobileMenu menu={menu} toggleMenu={toggleMenu} />
      </div>
    </nav>
  );
}

export default Nav;
