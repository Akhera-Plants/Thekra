import { Injectable } from '@nestjs/common';
import { nameMatchTier, searchKey, type ISearchQuery } from '../../common/text/search-key.js';
import { GoodDeedsService } from '../good-deeds/good-deeds.service.js';
import type { GoodDeedsQueryDto } from '../good-deeds/dto/good-deeds-query.dto.js';
import { ImanBranchesService } from '../iman-branches/iman-branches.service.js';
import type { BranchesQueryDto } from '../iman-branches/dto/branches-query.dto.js';
import { SinsService } from '../sins/sins.service.js';
import type { SinsQueryDto } from '../sins/dto/sins-query.dto.js';
import { TopicThemesService } from '../taxonomy/topic-themes.service.js';
import type { ISearchTopicHit } from './entities/search-hit.entity.js';

/** The topic lists change only with an import; an instance keeps its copy this long (the CDN window of the lists). */
const TOPICS_TTL_MS = 5 * 60_000;
/** Every public topic fits one page of each list (84 sins, 80 deeds, 77 branches today). */
const ALL_ROWS = 500;

interface IIndexedTopic {
  hit: ISearchTopicHit;
  /** Search keys of the Arabic and English titles. */
  keys: string[];
}

export interface ITopicIndex {
  sins: IIndexedTopic[];
  goodDeeds: IIndexedTopic[];
  topics: IIndexedTopic[];
}

export interface ITopicMatches {
  sins: ISearchTopicHit[];
  goodDeeds: ISearchTopicHit[];
  topics: ISearchTopicHit[];
}

function indexed(hit: ISearchTopicHit): IIndexedTopic {
  return { hit, keys: [hit.titleAr, hit.titleEn ?? ''].filter(Boolean).map(searchKey) };
}

/** Hits of one list, best match first, then the shorter title. */
export function matchTopics(list: readonly IIndexedTopic[], query: ISearchQuery): ISearchTopicHit[] {
  const ranked: Array<{ hit: ISearchTopicHit; tier: number }> = [];
  for (const entry of list) {
    const tiers = entry.keys.map((key) => nameMatchTier(key, query)).filter((tier): tier is number => tier !== null);
    if (tiers.length > 0) ranked.push({ hit: entry.hit, tier: Math.min(...tiers) });
  }
  ranked.sort((a, b) => a.tier - b.tier || a.hit.titleAr.length - b.hit.titleAr.length || a.hit.id.localeCompare(b.hit.id));
  return ranked.map((entry) => entry.hit);
}

/**
 * Sins, good deeds, branches of faith and topic themes for the global search. Reads the same public lists as the
 * site (SinsService.findAll and its siblings, so a hidden or empty topic never shows) and matches in memory: a few
 * hundred short titles.
 */
@Injectable()
export class SearchTopicsService {
  private cache: { index: ITopicIndex; at: number } | null = null;
  private loading: Promise<ITopicIndex> | null = null;

  constructor(
    private readonly sins: SinsService,
    private readonly goodDeeds: GoodDeedsService,
    private readonly branches: ImanBranchesService,
    private readonly themes: TopicThemesService,
  ) {}

  async match(query: ISearchQuery): Promise<ITopicMatches> {
    const index = await this.index();
    return {
      sins: matchTopics(index.sins, query),
      goodDeeds: matchTopics(index.goodDeeds, query),
      topics: matchTopics(index.topics, query),
    };
  }

  private async index(): Promise<ITopicIndex> {
    if (this.cache && Date.now() - this.cache.at < TOPICS_TTL_MS) return this.cache.index;
    // One load for concurrent requests; a failed load is not kept, so the next request tries again.
    this.loading ??= this.load()
      .then((index) => {
        this.cache = { index, at: Date.now() };
        return index;
      })
      .finally(() => {
        this.loading = null;
      });
    return this.loading;
  }

  private async load(): Promise<ITopicIndex> {
    const [sins, deeds, branches, themes] = await Promise.all([
      this.sins.findAll({ limit: ALL_ROWS, lang: 'ar' } as SinsQueryDto),
      this.goodDeeds.findAll({ limit: ALL_ROWS, lang: 'ar' } as GoodDeedsQueryDto),
      this.branches.findAll({ limit: ALL_ROWS, lang: 'ar' } as BranchesQueryDto),
      this.themes.index(),
    ]);
    const topic = (kind: 'sin' | 'good-deed', row: { slug: string; nameAr: string; name: string; quoteCount: number }) =>
      indexed({
        kind,
        id: `${kind}:${row.slug}`,
        titleAr: row.nameAr,
        titleEn: row.name || null,
        contextAr: null,
        contextEn: null,
        quoteCount: row.quoteCount,
        route: { section: kind === 'sin' ? 'sins' : 'good-deeds', slug: row.slug, theme: null },
      });
    const branchHits = branches.data.map((row) =>
      indexed({
        kind: 'branch',
        id: `branch:${row.number}`,
        titleAr: row.titleAr,
        titleEn: row.title,
        contextAr: null,
        contextEn: null,
        quoteCount: row.quoteCount,
        route: { section: 'branches', slug: String(row.number), theme: null },
      }),
    );
    const themeHits = themes.data.map((theme) => {
      const onSins = theme.topic.side === 'AVOID' ? theme.pages.sins : null;
      const slug = onSins ?? theme.pages.goodDeeds ?? theme.pages.sins ?? theme.topic.slug;
      return indexed({
        kind: 'theme',
        id: `theme:${theme.key}`,
        titleAr: theme.ar,
        titleEn: theme.en || null,
        contextAr: theme.pageTitleAr,
        contextEn: theme.pageTitleEn,
        quoteCount: null,
        route: { section: onSins ? 'sins' : theme.pages.goodDeeds ? 'good-deeds' : 'sins', slug, theme: theme.key },
      });
    });
    return {
      sins: sins.data.map((row) => topic('sin', row)),
      goodDeeds: deeds.data.map((row) => topic('good-deed', row)),
      topics: [...branchHits, ...themeHits],
    };
  }
}
