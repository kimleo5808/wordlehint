import { siteConfig } from '@/config/site'
import { GUIDE_SLUGS } from '@/data/guides'
import { getPosts } from '@/lib/getBlogs'
import { getAllPuzzles, getTodayDateString } from '@/lib/wordle-daily'
import { getArchiveSpellingBee, getSpellingBeeTodayDateString } from '@/lib/spelling-bee-daily'
import {
  DATE_PAGE_INDEX_WINDOW_DAYS,
  getConnectionsDatePages,
  getPipsDatePages,
  getStrandsDatePages,
  isDatePageExpired,
} from '@/lib/date-pages'
import type { MetadataRoute } from 'next'
import fs from 'fs/promises'
import matter from 'gray-matter'
import path from 'path'

const siteUrl = siteConfig.url

type ChangeFrequency = 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never' | undefined
type LastModifiedKind = 'site' | 'puzzle' | 'blog' | 'legal' | 'about' | 'contact'

const FALLBACK_LAST_MODIFIED = new Date('2024-01-01T00:00:00Z')
const STATIC_CONTENT_LAST_MODIFIED = new Date('2026-02-13T00:00:00Z')
const DEFAULT_DAILY_PUZZLE_LOOKBACK_DAYS = DATE_PAGE_INDEX_WINDOW_DAYS
const DEFAULT_DAILY_PUZZLE_MAX_URLS = 5000

const staticPageRules: Record<string, { changeFrequency: ChangeFrequency; lastModifiedKind: LastModifiedKind }> = {
  '': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/wordle-hint-today': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/wordle-hint': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/wordle-answers': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/wordle-repeats': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/todays-wordle-answer': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/yesterdays-wordle-answer': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/connections-hint-today': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/connections-answers': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/connections-stats': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/strands-hint-today': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/strands-answers': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/spelling-bee-answers': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/spelling-bee-word-history': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/spelling-bee-solver': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/5-letter-words/without-vowels': { changeFrequency: 'weekly', lastModifiedKind: 'puzzle' },
  '/spelling-bee-hints-today': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/pips-hint-today': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/pips-answers': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/how-to-play-pips': { changeFrequency: 'monthly', lastModifiedKind: 'site' },
  '/how-to-play-wordle': { changeFrequency: 'monthly', lastModifiedKind: 'site' },
  '/wordle-hint-faq': { changeFrequency: 'monthly', lastModifiedKind: 'site' },
  '/wordle-solver': { changeFrequency: 'monthly', lastModifiedKind: 'site' },
  '/wordle-analyzer': { changeFrequency: 'daily', lastModifiedKind: 'puzzle' },
  '/wordle-trap-trainer': { changeFrequency: 'monthly', lastModifiedKind: 'site' },
  '/make-your-own-wordle': { changeFrequency: 'monthly', lastModifiedKind: 'site' },
  '/best-wordle-starting-words': { changeFrequency: 'weekly', lastModifiedKind: 'puzzle' },
  '/wordle-unlimited': { changeFrequency: 'monthly', lastModifiedKind: 'site' },
  '/connections-unlimited': { changeFrequency: 'monthly', lastModifiedKind: 'site' },
  '/strands-unlimited': { changeFrequency: 'monthly', lastModifiedKind: 'site' },
  '/spelling-bee-unlimited': { changeFrequency: 'monthly', lastModifiedKind: 'site' },
  '/about': { changeFrequency: 'yearly', lastModifiedKind: 'about' },
  '/contact': { changeFrequency: 'yearly', lastModifiedKind: 'contact' },
  '/privacy-policy': { changeFrequency: 'yearly', lastModifiedKind: 'legal' },
  '/terms-of-service': { changeFrequency: 'yearly', lastModifiedKind: 'legal' },
}

function resolveStaticLastModified(kind: LastModifiedKind, dates: {
  site: Date
  puzzle: Date
  blog: Date
  legal: Date
  about: Date
  contact: Date
}): Date {
  switch (kind) {
    case 'puzzle':
      return dates.puzzle
    case 'blog':
      return dates.blog
    case 'legal':
      return dates.legal
    case 'about':
      return dates.about
    case 'contact':
      return dates.contact
    case 'site':
    default:
      return dates.site
  }
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

async function getContentLastUpdated(contentDirName: string, fallback: Date): Promise<Date> {
  const contentPath = path.join(process.cwd(), 'content', contentDirName, 'en.mdx')
  try {
    const mdx = await fs.readFile(contentPath, 'utf-8')
    const frontmatter = matter(mdx).data as { lastUpdated?: string | Date }
    if (!frontmatter.lastUpdated) return fallback

    const date = frontmatter.lastUpdated instanceof Date
      ? frontmatter.lastUpdated
      : new Date(frontmatter.lastUpdated)

    return Number.isNaN(date.getTime()) ? fallback : date
  } catch {
    return fallback
  }
}

function getRecentDailyPuzzles(
  puzzles: Array<{ date: string }>,
  today: string,
  limitDays: number,
  maxUrls: number
) {
  return puzzles
    .filter(puzzle => !isDatePageExpired(puzzle.date, today, limitDays))
    .slice(-maxUrls)
}

export async function getSitemapEntries(): Promise<MetadataRoute.Sitemap> {
  const dailyPuzzleLookbackDays = parsePositiveInt(
    process.env.SITEMAP_PUZZLE_LOOKBACK_DAYS,
    DEFAULT_DAILY_PUZZLE_LOOKBACK_DAYS
  )
  const dailyPuzzleMaxUrls = parsePositiveInt(
    process.env.SITEMAP_PUZZLE_MAX_URLS,
    DEFAULT_DAILY_PUZZLE_MAX_URLS
  )

  const staticPages = [
    '',
    '/wordle-hint-today',
    '/wordle-hint',
    '/wordle-answers',
    '/wordle-repeats',
    '/todays-wordle-answer',
    '/yesterdays-wordle-answer',
    '/connections-hint-today',
    '/connections-answers',
    '/connections-stats',
    '/strands-hint-today',
    '/strands-answers',
    '/spelling-bee-answers',
    '/spelling-bee-word-history',
    '/spelling-bee-solver',
    '/5-letter-words/without-vowels',
    '/spelling-bee-hints-today',
    '/pips-hint-today',
    '/pips-answers',
    '/how-to-play-pips',
    '/how-to-play-wordle',
    '/wordle-hint-faq',
    '/wordle-solver',
    '/wordle-analyzer',
    '/wordle-trap-trainer',
    '/make-your-own-wordle',
    '/best-wordle-starting-words',
    '/wordle-unlimited',
    '/connections-unlimited',
    '/strands-unlimited',
    '/spelling-bee-unlimited',
    '/about',
    '/contact',
    '/privacy-policy',
    '/terms-of-service',
  ]

  const priorityMap: Record<string, number> = {
    '': 1.0,
    '/wordle-hint-today': 0.95,
    '/wordle-hint': 0.8,
    '/wordle-answers': 0.9,
    '/wordle-repeats': 0.8,
    '/todays-wordle-answer': 0.9,
    '/yesterdays-wordle-answer': 0.7,
    '/connections-hint-today': 0.9,
    '/connections-answers': 0.8,
    '/connections-stats': 0.8,
    '/strands-hint-today': 0.9,
    '/strands-answers': 0.8,
    '/spelling-bee-answers': 0.9,
    '/spelling-bee-hints-today': 0.95,
    '/pips-hint-today': 0.9,
    '/pips-answers': 0.8,
    '/how-to-play-pips': 0.8,
    '/how-to-play-wordle': 0.9,
    '/wordle-solver': 0.9,
    '/best-wordle-starting-words': 0.85,
    '/wordle-unlimited': 0.85,
    '/connections-unlimited': 0.85,
    '/strands-unlimited': 0.85,
    '/spelling-bee-unlimited': 0.85,
  }

  const today = getTodayDateString()
  const beeToday = getSpellingBeeTodayDateString()
  const allPuzzles = getAllPuzzles()
  const dailyPuzzles = getRecentDailyPuzzles(allPuzzles, today, dailyPuzzleLookbackDays, dailyPuzzleMaxUrls)
  const puzzleModifiedDates = allPuzzles
    .map(p => new Date(`${p.date}T12:00:00Z`))
    .filter(date => !Number.isNaN(date.getTime()))
  const latestPuzzleModified = puzzleModifiedDates.length > 0
    ? new Date(Math.max(...puzzleModifiedDates.map(d => d.getTime())))
    : FALLBACK_LAST_MODIFIED

  const { posts } = await getPosts('en')
  const blogModifiedDates = posts
    .map(post => (post.date ? new Date(post.date) : null))
    .filter((date): date is Date => Boolean(date && !Number.isNaN(date.getTime())))
  const latestBlogModified = blogModifiedDates.length > 0
    ? new Date(Math.max(...blogModifiedDates.map(d => d.getTime())))
    : latestPuzzleModified
  const siteLastModified = new Date(
    Math.max(latestPuzzleModified.getTime(), latestBlogModified.getTime())
  )
  const [aboutLastModified, privacyLastModified, termsLastModified] = await Promise.all([
    getContentLastUpdated('about', STATIC_CONTENT_LAST_MODIFIED),
    getContentLastUpdated('privacy-policy', STATIC_CONTENT_LAST_MODIFIED),
    getContentLastUpdated('terms-of-service', STATIC_CONTENT_LAST_MODIFIED),
  ])

  const pages = staticPages.map(page => {
    const rule = staticPageRules[page] ?? { changeFrequency: 'monthly' as ChangeFrequency, lastModifiedKind: 'site' as LastModifiedKind }
    return {
      url: `${siteUrl}${page}`,
      lastModified: resolveStaticLastModified(rule.lastModifiedKind, {
        site: siteLastModified,
        puzzle: latestPuzzleModified,
        blog: latestBlogModified,
        legal: new Date(Math.max(privacyLastModified.getTime(), termsLastModified.getTime())),
        about: aboutLastModified,
        contact: aboutLastModified,
      }),
      changeFrequency: rule.changeFrequency,
      priority: priorityMap[page] ?? 0.8,
    }
  })

  const puzzlePages = dailyPuzzles.map(p => ({
    url: `${siteUrl}/wordle-hint/${p.date}`,
    lastModified: new Date(`${p.date}T12:00:00Z`),
    changeFrequency: 'yearly' as ChangeFrequency,
    priority: 0.6,
  }))

  const spellingBeePages = getRecentDailyPuzzles(
    getArchiveSpellingBee(),
    beeToday,
    dailyPuzzleLookbackDays,
    dailyPuzzleMaxUrls
  ).map(p => ({
    url: `${siteUrl}/spelling-bee-answers/${p.date}`,
    lastModified: new Date(`${p.date}T12:00:00Z`),
    changeFrequency: 'yearly' as ChangeFrequency,
    priority: 0.6,
  }))

  // Per-date Connections / Strands / Pips pages (recent indexable window only).
  const connectionsDatePages = getRecentDailyPuzzles(
    getConnectionsDatePages(),
    today,
    dailyPuzzleLookbackDays,
    dailyPuzzleMaxUrls
  ).map(p => ({
    url: `${siteUrl}/connections-answers/${p.date}`,
    lastModified: new Date(`${p.date}T12:00:00Z`),
    changeFrequency: 'yearly' as ChangeFrequency,
    priority: 0.6,
  }))
  const pipsDatePages = getRecentDailyPuzzles(
    getPipsDatePages(),
    today,
    dailyPuzzleLookbackDays,
    dailyPuzzleMaxUrls
  ).map(p => ({
    url: `${siteUrl}/pips-answers/${p.date}`,
    lastModified: new Date(`${p.date}T12:00:00Z`),
    changeFrequency: 'yearly' as ChangeFrequency,
    priority: 0.6,
  }))
  const strandsDatePages = getRecentDailyPuzzles(
    getStrandsDatePages(),
    today,
    dailyPuzzleLookbackDays,
    dailyPuzzleMaxUrls
  ).map(p => ({
    url: `${siteUrl}/strands-answers/${p.date}`,
    lastModified: new Date(`${p.date}T12:00:00Z`),
    changeFrequency: 'yearly' as ChangeFrequency,
    priority: 0.6,
  }))

  const letterGamePages = [4, 5, 6, 7, 8, 9, 10, 11].map(n => ({
    url: `${siteUrl}/${n}-letters`,
    lastModified: latestPuzzleModified,
    changeFrequency: 'weekly' as ChangeFrequency,
    priority: n === 5 ? 0.9 : 0.7,
  }))

  // Hand-crafted 5-letter word-list pages (hub + live starting-letter spokes).
  const wordListStartingLetters = 'abcdefghijklmnopqrstuvwxyz'.split('')
  // Ending-letter spokes roll out one at a time; keep in sync with LIVE_ENDING.
  const wordListEndingLetters = [
    'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
    'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
  ]
  // Contains-letter spokes roll out one at a time; keep in sync with the
  // /5-letter-words/with hub grid and check-word-bank-sync.mjs.
  const wordListContainsLetters = [
    'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
    'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
  ]
  const wordListPages = [
    {
      url: `${siteUrl}/5-letter-words`,
      lastModified: latestPuzzleModified,
      changeFrequency: 'weekly' as ChangeFrequency,
      priority: 0.8,
    },
    ...wordListStartingLetters.map(letter => ({
      url: `${siteUrl}/5-letter-words/starting-with-${letter}`,
      lastModified: latestPuzzleModified,
      changeFrequency: 'weekly' as ChangeFrequency,
      priority: 0.75,
    })),
    {
      url: `${siteUrl}/5-letter-words/ending-with`,
      lastModified: latestPuzzleModified,
      changeFrequency: 'weekly' as ChangeFrequency,
      priority: 0.8,
    },
    ...wordListEndingLetters.map(letter => ({
      url: `${siteUrl}/5-letter-words/ending-with-${letter}`,
      lastModified: latestPuzzleModified,
      changeFrequency: 'weekly' as ChangeFrequency,
      priority: 0.75,
    })),
    {
      url: `${siteUrl}/5-letter-words/with`,
      lastModified: latestPuzzleModified,
      changeFrequency: 'weekly' as ChangeFrequency,
      priority: 0.8,
    },
    ...wordListContainsLetters.map(letter => ({
      url: `${siteUrl}/5-letter-words/with-${letter}`,
      lastModified: latestPuzzleModified,
      changeFrequency: 'weekly' as ChangeFrequency,
      priority: 0.75,
    })),
  ]

  // 4/6/7-letter clusters (dynamic spoke routes; 5 keeps its own block above).
  const nLetterPages = [4, 6, 7].flatMap(len => [
    {
      url: `${siteUrl}/${len}-letter-words`,
      lastModified: latestPuzzleModified,
      changeFrequency: 'weekly' as ChangeFrequency,
      priority: 0.8,
    },
    ...wordListStartingLetters.map(letter => ({
      url: `${siteUrl}/${len}-letter-words/starting-with-${letter}`,
      lastModified: latestPuzzleModified,
      changeFrequency: 'weekly' as ChangeFrequency,
      priority: 0.7,
    })),
  ]).concat([
    {
      url: `${siteUrl}/4-letter-words/without-vowels`,
      lastModified: latestPuzzleModified,
      changeFrequency: 'monthly' as ChangeFrequency,
      priority: 0.7,
    },
  ])

  const guidesIndex = {
    url: `${siteUrl}/guides`,
    lastModified: siteLastModified,
    changeFrequency: 'monthly' as ChangeFrequency,
    priority: 0.7,
  }

  const guidePages = GUIDE_SLUGS.map(slug => ({
    url: `${siteUrl}/guides/${slug}`,
    lastModified: siteLastModified,
    changeFrequency: 'yearly' as ChangeFrequency,
    priority: 0.6,
  }))

  const blogIndex = {
    url: `${siteUrl}/blog`,
    lastModified: latestBlogModified,
    changeFrequency: 'weekly' as ChangeFrequency,
    priority: 0.7,
  }

  const postPages = posts
    .filter(post => Boolean(post.slug))
    .map(post => {
      const normalizedSlug = post.slug.startsWith('/') ? post.slug : `/${post.slug}`
      const postPath = normalizedSlug.startsWith('/blog/')
        ? normalizedSlug
        : `/blog${normalizedSlug}`

      return {
        url: `${siteUrl}${postPath}`,
        lastModified: post.date ? new Date(post.date) : latestBlogModified,
        changeFrequency: 'monthly' as ChangeFrequency,
        priority: 0.6,
      }
    })

  return [
    ...pages,
    ...puzzlePages,
    ...spellingBeePages,
    ...connectionsDatePages,
    ...strandsDatePages,
    ...pipsDatePages,
    ...letterGamePages,
    ...wordListPages,
    ...nLetterPages,
    guidesIndex,
    ...guidePages,
    blogIndex,
    ...postPages,
  ]
}

export function getLatestSitemapLastModified(entries: MetadataRoute.Sitemap): Date {
  const dates = entries
    .map(entry => {
      if (!entry.lastModified) return null
      return entry.lastModified instanceof Date
        ? entry.lastModified
        : new Date(entry.lastModified)
    })
    .filter((date): date is Date => Boolean(date && !Number.isNaN(date.getTime())))

  return dates.length > 0
    ? new Date(Math.max(...dates.map(date => date.getTime())))
    : FALLBACK_LAST_MODIFIED
}
