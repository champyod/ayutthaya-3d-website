import type { Metadata } from 'next'
import { IBM_Plex_Sans_Thai_Looped, Noto_Serif_Thai } from 'next/font/google'
import './globals.css'
import { STORY_STRINGS } from '../data/story'

const serif = Noto_Serif_Thai({
  subsets: ['thai'],
  weight: ['500', '600', '700'],
  display: 'swap',
  variable: '--font-noto-serif-thai',
})

const sans = IBM_Plex_Sans_Thai_Looped({
  subsets: ['thai'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-ibm-plex-thai-looped',
})

export const metadata: Metadata = {
  title: STORY_STRINGS.docTitle,
  description: '3D scrollytelling ของเมืองกรุงศรีอยุธยา',
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th" className={`${serif.variable} ${sans.variable}`}>
      <body>{children}</body>
    </html>
  )
}
