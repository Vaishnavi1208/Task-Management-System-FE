import { mergeList } from './merge';

describe('mergeList', () => {
  it('keeps what others added and removed meanwhile', () => {
    expect(mergeList(['a', 'b', 'c'], ['a', 'b', 'mine'], ['b', 'c', 'theirs'])).toEqual([
      'b',
      'theirs',
      'mine',
    ]);
  });

  it('adds nothing twice', () => {
    expect(mergeList(['a'], ['a', 'b'], ['a', 'b'])).toEqual(['a', 'b']);
  });
});
