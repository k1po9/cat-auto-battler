import { createBoardLayout, type BoardLayout } from "../contracts/index.ts";

export function formalBoard(): BoardLayout {
  return createBoardLayout("formal-2x3");
}

export function demoBoard(): BoardLayout {
  return createBoardLayout("demo-2x3");
}
