import { describe, expect, it } from 'vitest';
import {
  ALL_CURRICULUM_CATEGORIES,
  CORE_CURRICULUM,
  INDIAN_STATES,
  INDIAN_UNION_TERRITORIES,
  SPORTS_LIST,
} from '../src/data/curriculum-taxonomy';
import {
  adminLessonSchema,
  createPostSchema,
  profileUpdateSchema,
  quizSubmitSchema,
  voteSchema,
} from '../src/lib/validations';
import { checkRateLimit } from '../src/lib/rate-limit';

describe('ARETE Curriculum Completeness', () => {
  it('preserves all 39 core categories A through AM', () => {
    expect(CORE_CURRICULUM).toHaveLength(39);
    expect(CORE_CURRICULUM[0].code).toBe('A');
    expect(CORE_CURRICULUM[CORE_CURRICULUM.length - 1].code).toBe('AM');
  });

  it('includes all 28 Indian States and 8 Union Territories', () => {
    expect(INDIAN_STATES).toHaveLength(28);
    expect(INDIAN_UNION_TERRITORIES).toHaveLength(8);
    expect(INDIAN_STATES.some((s) => s.name === 'West Bengal')).toBe(true);
    expect(INDIAN_STATES.some((s) => s.name === 'Odisha')).toBe(true);
  });

  it('includes all 28 Sports disciplines', () => {
    expect(SPORTS_LIST).toHaveLength(28);
    expect(SPORTS_LIST).toContain('Cricket');
    expect(SPORTS_LIST).toContain('Chess');
    expect(SPORTS_LIST).toContain('Esports');
  });

  it('has unique category slugs and subject slugs across the entire curriculum', () => {
    const catSlugs = new Set<string>();
    const subSlugs = new Set<string>();
    for (const cat of ALL_CURRICULUM_CATEGORIES) {
      expect(catSlugs.has(cat.slug)).toBe(false);
      catSlugs.add(cat.slug);
      for (const sub of cat.subjects) {
        expect(subSlugs.has(sub.slug)).toBe(false);
        subSlugs.add(sub.slug);
      }
    }
  });
});

describe('API Zod Validation & Security Guards', () => {
  it('rejects invalid usernames on profile update', () => {
    const bad = profileUpdateSchema.safeParse({ username: 'Admin User!!' });
    expect(bad.success).toBe(false);
    const good = profileUpdateSchema.safeParse({
      username: 'marcus_aurelius',
      visibility: 'members',
    });
    expect(good.success).toBe(true);
  });

  it('validates text vs link community posts', () => {
    const badLink = createPostSchema.safeParse({
      community_id: '550e8400-e29b-41d4-a716-446655440000',
      title: 'Valid Post Title',
      post_type: 'link',
      link_url: '',
    });
    expect(badLink.success).toBe(false);

    const validText = createPostSchema.safeParse({
      community_id: '550e8400-e29b-41d4-a716-446655440000',
      title: 'First Principles Analysis of Habit Loops',
      post_type: 'text',
      body: 'Breaking habits down into cue, craving, response, and reward reveals clear interventions.',
    });
    expect(validText.success).toBe(true);
  });

  it('restricts vote values strictly to -1, 0, or 1', () => {
    expect(
      voteSchema.safeParse({
        target_type: 'post',
        target_id: '550e8400-e29b-41d4-a716-446655440000',
        vote_value: 1,
      }).success
    ).toBe(true);
    expect(
      voteSchema.safeParse({
        target_type: 'post',
        target_id: '550e8400-e29b-41d4-a716-446655440000',
        vote_value: 5,
      }).success
    ).toBe(false);
  });

  it('validates quiz submissions and lesson editor payloads', () => {
    expect(
      quizSubmitSchema.safeParse({
        quiz_id: '550e8400-e29b-41d4-a716-446655440000',
        answers: [],
      }).success
    ).toBe(false);

    expect(
      adminLessonSchema.safeParse({
        topic_id: '550e8400-e29b-41d4-a716-446655440000',
        slug: 'stoic-dichotomy-of-control',
        title: 'The Stoic Dichotomy of Control',
        level: 'beginner',
        status: 'published',
        content: { introduction: 'Distinguish what is up to us from what is not.' },
      }).success
    ).toBe(true);
  });

  it('enforces per-client rate limiting', () => {
    const key = `test-client-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(false);
  });
});
