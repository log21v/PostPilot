// Quản lý trạng thái tự kiểm tra lại cho từng thẻ bản nháp (chống chạy chồng khi sửa liên tiếp).

export interface DraftRecheckState {
  /** Thế hệ kiểm tra mới nhất theo từng ref; kết quả cũ hơn thế hệ hiện tại sẽ bị bỏ qua. */
  generations: Readonly<Record<string, number>>;
  /** Các ref đang chạy tự kiểm tra lại. */
  recheckingRefs: ReadonlySet<string>;
  /** Các ref có lần tự kiểm tra lại gần nhất bị lỗi (chỉ lúc này mới hiện nút "Kiểm tra lại"). */
  failedRefs: ReadonlySet<string>;
  /** Thông báo lỗi gần nhất theo từng ref (khi lần tự kiểm lỗi). */
  errorsByRef: Readonly<Record<string, string>>;
}

export function createEmptyRecheckState(): DraftRecheckState {
  return {
    generations: {},
    recheckingRefs: new Set(),
    failedRefs: new Set(),
    errorsByRef: {},
  };
}

export function startDraftRecheck(
  state: DraftRecheckState,
  ref: string,
): { state: DraftRecheckState; generation: number } {
  const generation = (state.generations[ref] ?? 0) + 1;
  const recheckingRefs = new Set(state.recheckingRefs);
  recheckingRefs.add(ref);

  const failedRefs = new Set(state.failedRefs);
  failedRefs.delete(ref);

  const errorsByRef = { ...state.errorsByRef };
  delete errorsByRef[ref];

  return {
    generation,
    state: {
      generations: { ...state.generations, [ref]: generation },
      recheckingRefs,
      failedRefs,
      errorsByRef,
    },
  };
}

export function isCurrentDraftRecheck(
  state: DraftRecheckState,
  ref: string,
  generation: number,
): boolean {
  return state.generations[ref] === generation;
}

export function completeDraftRecheckSuccess(
  state: DraftRecheckState,
  ref: string,
  generation: number,
): { state: DraftRecheckState; applied: boolean } {
  if (!isCurrentDraftRecheck(state, ref, generation)) {
    return { state, applied: false };
  }

  const recheckingRefs = new Set(state.recheckingRefs);
  recheckingRefs.delete(ref);

  const failedRefs = new Set(state.failedRefs);
  failedRefs.delete(ref);

  const errorsByRef = { ...state.errorsByRef };
  delete errorsByRef[ref];

  return {
    applied: true,
    state: {
      generations: state.generations,
      recheckingRefs,
      failedRefs,
      errorsByRef,
    },
  };
}

export function completeDraftRecheckFailure(
  state: DraftRecheckState,
  ref: string,
  generation: number,
  errorMessage: string,
): { state: DraftRecheckState; applied: boolean } {
  if (!isCurrentDraftRecheck(state, ref, generation)) {
    return { state, applied: false };
  }

  const recheckingRefs = new Set(state.recheckingRefs);
  recheckingRefs.delete(ref);

  const failedRefs = new Set(state.failedRefs);
  failedRefs.add(ref);

  return {
    applied: true,
    state: {
      generations: state.generations,
      recheckingRefs,
      failedRefs,
      errorsByRef: {
        ...state.errorsByRef,
        [ref]: errorMessage,
      },
    },
  };
}

export function cancelDraftRecheck(
  state: DraftRecheckState,
  ref: string,
): DraftRecheckState {
  const nextGen = (state.generations[ref] ?? 0) + 1;
  const recheckingRefs = new Set(state.recheckingRefs);
  recheckingRefs.delete(ref);

  const failedRefs = new Set(state.failedRefs);
  failedRefs.delete(ref);

  const errorsByRef = { ...state.errorsByRef };
  delete errorsByRef[ref];

  return {
    generations: { ...state.generations, [ref]: nextGen },
    recheckingRefs,
    failedRefs,
    errorsByRef,
  };
}
