---
title: 'Secret Treaties — a knapsack that forgot to be hard'
date: 2026-09-14
summary: 'CSAW crypto. A Merkle-Hellman knapsack cipher with a density low enough that LLL does the heavy lifting. Build the CJLOSS lattice, reduce, read the flag off the short vectors — and BKZ-brute the three blocks that LLL sulks on.'
platform: CSAW CTF 2026 Quals
category: crypto
difficulty: medium
tags: [crypto, lattice, lll, knapsack, merkle-hellman, subset-sum]
chain:
  - { phase: 'Recon', label: 'The pubkey header admits it: Merkle-Hellman, 72-bit blocks' }
  - { phase: 'Weakness', label: 'Knapsack density is low enough for a lattice attack' }
  - { phase: 'Exploit', label: 'Build the CJLOSS lattice and let LLL hunt short vectors' }
  - { phase: 'Foothold', label: 'Four of the seven blocks fall to plain LLL' }
  - { phase: 'Escalation', label: 'BKZ, shuffled columns and a bigger M break the last three' }
  - { phase: 'Flag', label: 'All seven blocks decode; the flag is the writeup' }
---

> [!NOTE]
> Challenge gives you a `pubkey.txt` (72 big integers), a `ciphertext.txt` (7 numbers), and a smug little comment at the top of the pubkey file that basically says "this is Merkle-Hellman, good luck." Reader, it was not good luck. It was 1982 catching up with a CTF author.

## The "encryption"

Merkle-Hellman is a knapsack cryptosystem, which is a fancy way of saying **subset-sum**. Public key is a list of integers `a[0..71]`. Each 9-byte block of the flag becomes 72 bits (MSB-first per byte, because of course), and the ciphertext for that block is just:

```
c = Σ a[i]   for every bit i that's set
```

That's it. No AES, no RSA, just "add up some of these numbers and good luck figuring out which ones." Which *sounds* terrifying — subset-sum is NP-complete, the textbooks love reminding you — right up until you remember the one thing every crypto author eventually fumbles: **density**.

The header basically handed us the whole blueprint:

```
# Merkle-Hellman public key (72 elements)
# Each flag block is 9 bytes = 72 bits (MSB-first per byte).
# ciphertext = sum of pubkey[i] for every set bit i.
```

> [!TIP]
> Density `d = n / log2(max(a_i))`. When `d < ~0.94`, the Lagarias–Odlyzko / CJLOSS lattice attack solves the subset-sum *almost every time*. NP-complete in the worst case does not mean hard on the instance someone actually shipped you. This is the crypto equivalent of a "do not push to prod on Friday" sign that someone pushed to prod on a Friday.

## The plan: make LLL do my homework

The CJLOSS trick: you encode "which subset sums to `c`" as a **short vector** in a lattice, then let LLL go find short vectors for you. You build an `(n+1)×(n+1)` basis like this:

- A `2·I` block in the top-left (one row per pubkey element).
- A big multiplier `M` welded onto the last column so that any lattice vector where the subset-sum doesn't land *exactly* on the target gets a gigantic, LLL-hating last coordinate.
- A row of `1`s that carries the actual target `c` (also times `M`).

After reduction, the row you want has a **zero in the last column** (sum matched) and the rest of its entries are all `±1`. Flip each `±1` back into a `0/1` bit, check the subset actually sums to `c`, and you've recovered 72 bits = 9 flag bytes.

```python
from fpylll import IntegerMatrix, LLL

def solve_block(a, s):
    n = len(a)
    M = 2 ** 20                       # weight the target column hard
    B = IntegerMatrix(n + 1, n + 1)
    for i in range(n):
        B[i, i] = 2                   # 2*I : encodes the ±1 choice
        B[i, n] = M * a[i]
    for j in range(n):
        B[n, j] = 1
    B[n, n] = M * s                   # the target sum, weighted

    LLL.reduction(B)

    for r in range(n + 1):
        row = [B[r, c] for c in range(n + 1)]
        if row[n] != 0:               # last coord nonzero => sum didn't match
            continue
        for sign in (1, -1):          # short vector could be v or -v
            bits = [(1 - sign * v) // 2 for v in row[:n]]
            if all(b in (0, 1) for b in bits) and \
               sum(a[i] for i in range(n) if bits[i]) == s:
                return bits
    return None
```

Run it, decode each block MSB-first, and most of the flag just... falls out. Four of the seven blocks surrendered to plain LLL immediately. I felt like a genius for roughly 40 seconds.

## The three blocks that said no

Blocks 0, 3, and 6 didn't come out on the first pass. LLL found short vectors, just not *the* short vector — the target vector was sitting slightly outside what a single reduction wanted to cough up. Classic. You're never so humble as when 4/7 of a flag is taunting you.

Two cheap upgrades fix this, no galaxy brain required:

1. **BKZ** with increasing block sizes (30 → 45 → 60). Stronger reduction, finds shorter vectors, costs you a couple seconds per block.
2. **Randomized column permutations.** Shuffle the pubkey order, rebuild the lattice, roll the dice again. Different basis, different luck. Seed it, loop it, unshuffle the answer at the end.

```python
import random
random.seed(1337)
for _ in range(400):
    perm = list(range(n)); random.shuffle(perm)
    aa   = [a[perm[i]] for i in range(n)]
    M    = random.choice([2**20, 2**30, 2**40, 2**60, 2**80])
    bits = attempt(aa, target, M, bkz_sizes=[30, 45, 60])
    if bits:
        real = [0] * n
        for i in range(n):
            real[perm[i]] = bits[i]     # undo the shuffle
        break
```

Block 3 fell on **iteration 0** of the randomized run with `M = 2**80`. Which means the only reason it didn't fall earlier is that my first script used a timid little `M = 2**20` and I hadn't thought to just... crank it. The lesson, as always in CTF crypto: when the math won't cooperate, bribe it with a bigger constant and try again 200 times.

## Flag

![secret-treaties solver recovering all 7 blocks and printing the flag](./images/secret-treaties/secret-treaties-solve.png)

```
csaw{LLL_turns_kn4ps4cks_1nt0_p4nc4k3s_wh3n_d3ns1ty_1s_l0w}
```

The flag is, genuinely, the writeup. Low density turns your knapsack into a pancake, and LLL is holding the spatula. Ten out of ten, no notes, would let a 40-year-old lattice algorithm do my homework again.

> [!NOTE]
> **TL;DR for future me:** see "Merkle-Hellman" → immediately check density → if it's low, CJLOSS lattice + LLL → if a block sulks, BKZ + 200 randomized permutations + a stupidly large `M`. Do not, under any circumstances, try to be clever about the subset-sum directly. That way lies madness and an unsolved challenge.
