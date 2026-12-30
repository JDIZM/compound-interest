#!/usr/bin/env bash
# Install the packed library in an empty project, without vite, and type-check it with skipLibCheck off.
# Run `npm run build` first.
set -euo pipefail

dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
npm pack --silent --pack-destination "$dir" >/dev/null
cd "$dir"
npm init -y >/dev/null
npm install --silent ./*.tgz typescript@6

cat >index.ts <<'TS'
import { compoundInterestPerPeriod } from "@jdizm/finance-calculator";
import type { CompoundInterestResult, IOptions } from "@jdizm/finance-calculator/types/calculator";

const options: IOptions = { type: "lumpSum", principal: 500, rate: 3.4, years: 2 };
const result: CompoundInterestResult = compoundInterestPerPeriod(options);
export const endBalance: number = result.endBalance;
// @ts-expect-error a balance is not a string, so this fails if the types resolve to any
export const wrong: string = result.endBalance;
TS
npx tsc --noEmit --strict --module preserve --target es2022 --skipLibCheck false index.ts
echo "types: ok"
