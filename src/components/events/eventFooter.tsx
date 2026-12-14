import React from "react";
import { Box } from "@mui/material";
import { Icon } from "@iconify/react";
import logoOrange from "../../assets/website/logo-orange.svg";
import appStoreBtn from "../../assets/website/app-store-btn.svg";
import googlePlayBtn from "../../assets/website/google-play-btn.svg";
import appStoreBtnWhite from "../../assets/website/app-store-btn-white.svg";
import googlePlayBtnWhite from "../../assets/website/google-play-btn-white.svg";
import sendIcon from "../../assets/website/send-icon.svg";
import newsIcon from "../../assets/website/news-icon.svg";
import fbIcon from "../../assets/website/fb-icon.svg";
import instagramIcon from "../../assets/website/instagram-icon.svg";
import twitterIcon from "../../assets/website/twitter-icon.svg";
import linkedinIcon from "../../assets/website/linkedin-icon.svg";

/**
 * Same "Join Our Community" banner and footer as gosayhelloapp.com
 * (css/modern.css), so the public event pages and the website match.
 */
const ORANGE = "#EC7D30";
const GRAD = "linear-gradient(135deg, #F7A25A 0%, #EC7D30 45%, #D9601F 100%)";
const FONT = '"Plus Jakarta Sans", "Montserrat", -apple-system, "Segoe UI", sans-serif';
const SITE = "https://gosayhelloapp.com";
const APP_STORE = "https://apps.apple.com/us/app/gosayhello/id1585044833";
const GOOGLE_PLAY = "https://play.google.com/store/apps/details?id=com.gosayhello&pli=1";

const gradText = {
  background: GRAD,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
} as const;

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

const linkSx = {
  position: "relative",
  display: "inline-flex",
  alignItems: "center",
  fontFamily: FONT,
  fontSize: 16,
  lineHeight: "24px",
  color: "rgba(255,255,255,0.68)",
  textDecoration: "none",
  transition: "color .25s ease, padding-left .25s ease",
  "&:hover": { color: "#fff", pl: "6px" },
  "&:hover::before": {
    content: '""',
    position: "absolute",
    left: "-4px",
    top: "50%",
    width: 5,
    height: 5,
    mt: "-2px",
    borderRadius: "50%",
    background: ORANGE,
  },
} as const;

const imgLinkSx = {
  display: "inline-block",
  "& img": { display: "block", transition: "transform .2s ease" },
  "&:hover img": { transform: "translateY(-2px)" },
} as const;

const Heading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box
    component="h5"
    sx={{
      m: 0,
      mb: "22px",
      fontFamily: FONT,
      fontSize: 13,
      fontWeight: 700,
      letterSpacing: "0.16em",
      textTransform: "uppercase",
      color: ORANGE,
    }}
  >
    {children}
  </Box>
);

const LinkList: React.FC<{ links: { label: string; href: string; icon?: string }[] }> = ({ links }) => (
  <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "flex", flexDirection: "column", gap: "12px" }}>
    {links.map((l) => (
      <li key={l.label}>
        <Box component="a" href={l.href} {...ext} sx={linkSx}>
          {l.icon && <Box component="img" src={l.icon} alt="" sx={{ mr: 1, height: 42, width: 42 }} />}
          {l.label}
        </Box>
      </li>
    ))}
  </Box>
);

const Cta: React.FC<{ title: string; sub: string; href: string }> = ({ title, sub, href }) => (
  <Box
    component="a"
    href={href}
    {...ext}
    sx={{
      position: "relative",
      display: "block",
      p: { xs: "16px 52px 15px 18px", md: "20px 60px 19px 22px" },
      borderRadius: "16px",
      textDecoration: "none",
      textAlign: "left",
      border: "1.5px solid rgba(236,125,48,.7)",
      background: "linear-gradient(135deg, rgba(236,125,48,.14), rgba(236,125,48,.04))",
      transition: "background .25s ease, border-color .25s ease, transform .25s ease, box-shadow .25s ease",
      "&:hover": {
        borderColor: ORANGE,
        background: "linear-gradient(135deg, rgba(236,125,48,.24), rgba(236,125,48,.08))",
        boxShadow: "0 12px 30px rgba(236,125,48,.18)",
        transform: "translateY(-2px)",
      },
      "&:hover i": { background: GRAD, color: "#fff" },
    }}
  >
    <Box
      component="b"
      sx={{ display: "block", fontFamily: FONT, fontWeight: 800, fontSize: { xs: 19, md: 22 }, lineHeight: 1.2, letterSpacing: "-.01em", pb: "2px", ...gradText }}
    >
      {title}
    </Box>
    <Box
      component="small"
      sx={{ display: "block", mt: "5px", fontFamily: FONT, fontWeight: 600, fontSize: 11, lineHeight: 1.3, letterSpacing: ".12em", textTransform: "uppercase", color: "rgba(255,255,255,.6)" }}
    >
      {sub}
    </Box>
    <Box
      component="i"
      aria-hidden
      sx={{
        position: "absolute",
        right: 16,
        top: "50%",
        transform: "translateY(-50%)",
        width: 30,
        height: 30,
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        fontStyle: "normal",
        fontSize: 15,
        color: "#FFB27A",
        background: "rgba(236,125,48,.16)",
        transition: "background .25s ease, color .25s ease",
      }}
    >
      &#8599;
    </Box>
  </Box>
);

const Footer = () => {
  const year = new Date().getFullYear();
  return (
    <Box sx={{ fontFamily: FONT, color: "#fff" }}>
      {/* Join Our Community */}
      <Box
        sx={{
          position: "relative",
          overflow: "hidden",
          textAlign: "center",
          borderRadius: "32px",
          px: { xs: "22px", md: 6 },
          py: { xs: 8, md: 16 },
          background: [
            "radial-gradient(600px 320px at 15% 0%, rgba(247,162,90,0.55), rgba(0,0,0,0) 70%)",
            "radial-gradient(600px 360px at 100% 100%, rgba(236,125,48,0.45), rgba(0,0,0,0) 70%)",
            "linear-gradient(135deg, #1B1511 0%, #120E0B 100%)",
          ].join(", "),
          boxShadow: "0 0 0 1px rgba(255,255,255,0.07), 0 40px 100px rgba(0,0,0,0.5)",
          "&::before": {
            content: '""',
            position: "absolute",
            inset: 0,
            backgroundImage:
              "linear-gradient(rgba(255,255,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.5) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
            opacity: 0.05,
            pointerEvents: "none",
          },
        }}
      >
        <Box sx={{ position: "relative" }}>
          <Box
            component="h2"
            sx={{ m: 0, mb: 1, fontFamily: FONT, fontWeight: 300, fontSize: { xs: 28, md: 56 }, lineHeight: 1.05, letterSpacing: "-0.03em", color: "#fff" }}
          >
            Join Our Community
          </Box>
          <Box
            component="h2"
            sx={{
              display: "inline-block",
              m: 0,
              mb: 3,
              px: "0.14em",
              pt: "0.06em",
              pb: "0.18em",
              fontFamily: FONT,
              fontWeight: 800,
              fontSize: { xs: 28, md: 56 },
              lineHeight: 1.2,
              letterSpacing: "-0.03em",
              ...gradText,
            }}
          >
            Face-to-Face
            <br />
            IRL Networking
          </Box>
          <Box
            component="p"
            sx={{ m: 0, mb: { xs: 5.5, md: 5 }, fontFamily: FONT, fontSize: { xs: 16, md: 18 }, lineHeight: 1.7, color: "rgba(255,255,255,0.75)" }}
          >
            GoSayHELLO to the right people, in the same place, at the same time.
          </Box>
          <Box sx={{ display: "flex", flexDirection: { xs: "column", lg: "row" }, alignItems: "center", justifyContent: "center", gap: 2 }}>
            <Box component="a" href={APP_STORE} {...ext} sx={imgLinkSx}>
              <img src={appStoreBtn} height={63} alt="Download on the App Store" />
            </Box>
            <Box component="a" href={GOOGLE_PLAY} {...ext} sx={imgLinkSx}>
              <img src={googlePlayBtn} height={63} alt="Get it on Google Play" />
            </Box>
          </Box>
        </Box>
      </Box>

      {/* Footer */}
      <Box
        component="footer"
        sx={{
          position: "relative",
          mt: { xs: 6, md: 8 },
          pt: { xs: "90px", md: 12 },
          pb: "60px",
          background: "radial-gradient(60% 300px at 50% 0%, rgba(236,125,48,0.18), rgba(0,0,0,0) 70%)",
          "&::before": {
            content: '""',
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            height: "1px",
            background: "linear-gradient(90deg, transparent, rgba(236,125,48,.7), transparent)",
          },
        }}
      >
        <Box sx={{ textAlign: "center", mb: 6 }}>
          <Box component="a" href={SITE} aria-label="GoSayHELLO website" sx={{ display: "inline-block" }}>
            <Box
              component="img"
              src={logoOrange}
              alt="GoSayHELLO"
              sx={{ display: "block", height: { xs: 110, md: 127 }, maxWidth: "100%", filter: "drop-shadow(0 12px 40px rgba(236,125,48,.35))" }}
            />
          </Box>
          {/* Back to the website (same tab) */}
          <Box>
            <Box
              component="a"
              href={SITE}
              sx={{
                mt: 3,
                display: "inline-flex",
                alignItems: "center",
                gap: 1,
                px: 3,
                py: 1.5,
                borderRadius: 999,
                background: "rgba(255, 255, 255, .06)",
                border: "1px solid rgba(255, 255, 255, .22)",
                color: "#fff",
                fontFamily: FONT,
                fontSize: 14,
                fontWeight: 700,
                letterSpacing: ".04em",
                textDecoration: "none",
                transition: "background .25s ease, transform .25s ease, border-color .25s ease",
                "& .arr": { display: "inline-flex", transition: "transform .25s ease" },
                "&:hover": { background: "rgba(255, 255, 255, .14)", borderColor: "rgba(236,125,48,.7)", transform: "translateY(-1px)" },
                "&:hover .arr": { transform: "translateX(3px)" },
              }}
            >
              <Icon icon="ph:globe-simple-bold" width={18} color={ORANGE} />
              Visit Our Website
              <Box component="span" className="arr">
                <Icon icon="ph:arrow-right-bold" width={14} />
              </Box>
            </Box>
          </Box>
        </Box>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
            gap: { xs: "10px", md: 2 },
            maxWidth: 860,
            mx: "auto",
            mb: { xs: 4.5, md: 6 },
          }}
        >
          <Cta title="Share Your Story" sub="GoSayHELLO Mag Studio · opens a new tab" href="https://gosayhello.io/mag/studio" />
          <Cta title="Create Contact Card" sub="Digital card on GoSayHELLO · opens a new tab" href="https://gosayhello.io/" />
        </Box>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr 1fr", md: "2fr 3fr 3fr 2fr 2fr" },
            columnGap: 3,
            rowGap: 4,
          }}
        >
          <Box>
            <Heading>Get the App</Heading>
            <Box component="a" href={APP_STORE} {...ext} sx={{ ...imgLinkSx, display: "block", mb: 2 }}>
              <Box component="img" src={appStoreBtnWhite} alt="Download on the App Store" sx={{ width: "100%", maxWidth: 160 }} />
            </Box>
            <Box component="a" href={GOOGLE_PLAY} {...ext} sx={{ ...imgLinkSx, display: "block" }}>
              <Box component="img" src={googlePlayBtnWhite} alt="Get it on Google Play" sx={{ width: "100%", maxWidth: 160 }} />
            </Box>
          </Box>
          <Box>
            <Heading>Useful Links</Heading>
            <LinkList
              links={[
                { label: "Home", href: SITE },
                { label: "About", href: `${SITE}/about-us.html` },
                { label: "Contact Us", href: `${SITE}/contact-us.html` },
              ]}
            />
          </Box>
          <Box>
            <Heading>Resources</Heading>
            <LinkList
              links={[
                { label: "FAQs", href: `${SITE}/faq.html` },
                { label: "Learn More", href: `${SITE}/learn-more.html` },
                { label: "White Paper", href: `${SITE}/GoSayHELLO_Whitepaper_v1.3_01.19.2023.pdf` },
                { label: "Pitch Deck", href: "https://drive.google.com/file/d/1QV9nB2dr0V5Yx49PKxJp81gtqv285We8/view" },
                { label: "Podcasts", href: "https://podcasts.apple.com/us/podcast/gosayhello/id1602876164" },
              ]}
            />
          </Box>
          <Box>
            <Heading>Community</Heading>
            <LinkList
              links={[
                { label: "Discussions", href: "https://t.me/gosayhelloapp", icon: sendIcon },
                { label: "News", href: "https://t.me/gosayhelloappnews", icon: newsIcon },
              ]}
            />
          </Box>
          <Box sx={{ gridColumn: { xs: "1 / -1", md: "auto" } }}>
            <Heading>Follow Us</Heading>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              {[
                { href: "https://www.facebook.com/GoSayHELLOapp", icon: fbIcon, label: "Facebook" },
                { href: "https://www.instagram.com/gosayhelloapp/", icon: instagramIcon, label: "Instagram" },
                { href: "https://twitter.com/gosayhelloapp", icon: twitterIcon, label: "Twitter" },
                { href: "https://www.linkedin.com/company/gosayhello-app-inc/", icon: linkedinIcon, label: "LinkedIn" },
              ].map((s) => (
                <Box key={s.label} component="a" href={s.href} {...ext} aria-label={s.label} sx={imgLinkSx}>
                  <img src={s.icon} height={42} width={42} alt="" />
                </Box>
              ))}
            </Box>
          </Box>
        </Box>

        <Box
          component="ul"
          sx={{
            listStyle: "none",
            p: 0,
            m: 0,
            mt: 6,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            columnGap: { xs: 3, lg: 5.5 },
            rowGap: 1.5,
          }}
        >
          {[
            { label: "Terms & Conditions", href: `${SITE}/terms-conditions.html` },
            { label: "Privacy Policy", href: `${SITE}/privacy-policy.html` },
            { label: "Cookie Policy", href: `${SITE}/cookie-policy.html` },
          ].map((l) => (
            <li key={l.label}>
              <Box component="a" href={l.href} {...ext} sx={{ ...linkSx, whiteSpace: "nowrap" }}>
                {l.label}
              </Box>
            </li>
          ))}
        </Box>
        <Box sx={{ mt: 3, textAlign: "center", fontFamily: FONT, fontSize: 14, color: "rgba(255,255,255,0.4)" }}>
          GoSayHELLO © {year}. All Rights Reserved.
        </Box>
      </Box>
    </Box>
  );
};

export default Footer;
