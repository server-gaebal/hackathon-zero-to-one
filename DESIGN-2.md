---
version: alpha
name: Hackathon Mini Design System
colors:
  primary: "#D9383A"
  primary-soft: "#FDF2F2"
  secondary: "#1F5E4B"
  bg: "#FFFFFF"
  surface: "#F5F6F8"
  text: "#191F28"
  text-sub: "#6B7684"
  border: "#E5E8EB"
  success: "#18A957"
  warning: "#F59E0B"
  error: "#EF4444"
typography:
  heading:
    fontFamily: IBM Plex Sans KR
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: -0.02em
  title:
    fontFamily: IBM Plex Sans KR
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: IBM Plex Sans KR
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
  caption:
    fontFamily: IBM Plex Sans KR
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
rounded:
  sm: 8px
  input: 10px
  md: 12px
  lg: 16px
  sheet: 20px
  full: 999px
spacing:
  xs: 8px
  sm: 12px
  md: 16px
  margin: 20px
  lg: 24px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.bg}"
    rounded: "{rounded.md}"
    height: 48px
    padding: 20px
  input-default:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    rounded: "{rounded.input}"
    height: 46px
    padding: 14px
  card-default:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: 16px
---

## Overview
Clean, high-contrast Korean mobile-first web app interface designed for rapid hackathon prototyping (375px mobile web & 1280px desktop responsive). Friendly, clear visual hierarchy with generous touch targets.

## Colors
- **Primary (#D9383A):** Main brand accent for primary CTAs and key highlights.
- **Primary Soft (#FDF2F2):** Light tint for selected chips, badges, and subtle callout backgrounds.
- **Secondary (#1F5E4B):** Supporting accent color.
- **Bg (#FFFFFF):** Primary page background.
- **Surface (#F5F6F8):** Card, input, and skeleton container background.
- **Text (#191F28):** Primary ink for headings and body copy.
- **Text Sub (#6B7684):** Secondary ink for captions, placeholders, and metadata.
- **Border (#E5E8EB):** 1px hairline dividers and input borders.
- **Semantic:** Success `#18A957`, Warning `#F59E0B`, Error `#EF4444`.

## Typography
- **Font Family:** IBM Plex Sans KR (Korean + Latin).
- **Heading:** 22px Bold (700), line-height 1.35, letter-spacing -0.02em.
- **Title:** 18px SemiBold (600), line-height 1.4.
- **Body:** 15px Regular (400), line-height 1.5.
- **Caption:** 12px Medium (500), line-height 1.4.

## Layout
- Mobile-first 375px frame with 20px horizontal page margin, 24px section gap, and 12px element gap.
- Responsive desktop layout up to 1280px centered container.
- Top Header bar: 56px height, 20px horizontal padding.

## Shapes
- Flat, clean surfaces with 1px `#E5E8EB` borders instead of heavy drop shadows.
- Border radius scale: Input `10px`, Button & Toast `12px`, Card `16px`, Bottom Sheet/Modal `20px`, Chip/Tag `999px`.

## Components
- **Button:** 48px height, 20px horizontal padding, 12px radius, primary fill `#D9383A` with white text.
- **Input:** 46px height, 14px horizontal padding, 10px radius, 1px `#E5E8EB` border.
- **Card:** 16px padding, 16px radius, 12px inner element gap, `#F5F6F8` surface or `#FFFFFF` with 1px `#E5E8EB` border.
- **Chip / Tag:** 32px height, 12px horizontal padding, 999px pill radius, 13px Medium text.
- **Toast:** 44px height, 16px horizontal padding, 12px radius, dark translucent background `rgba(25, 31, 40, 0.9)`.
- **Bottom Sheet / Modal:** 20px top radius, 24px 20px padding, `rgba(0, 0, 0, 0.45)` backdrop dim.
- **Icons:** Lucide Icons (`20px` or `24px`, `1.75px`–`2px` stroke).

## Do's and Don'ts
- Use `Primary (#D9383A)` only for the main action per screen so hierarchy stays clear.
- Keep `375px` mobile screens readable with `20px` side margins and `48px` touch targets.
- Do not mix heavy drop shadows with `#E5E8EB` borders; prefer flat surface + hairline border.
- Always include Empty State and Loading Skeleton states alongside main screens.
