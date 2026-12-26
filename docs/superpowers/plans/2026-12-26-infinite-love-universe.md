# Infinite Love Universe Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A zoomable bouquet of five roses built entirely from original poetry, with no bottom to the zoom.

**Architecture:** Every glyph is a node whose children are smaller words laid on its inked strips. The camera is stored relative to the node containing the viewport; drawing starts two ancestors above it.

**Tech Stack:** Vanilla ES modules, Canvas 2D, `node --test`. No dependencies.

**Spec:** `docs/superpowers/specs/2026-12-26-infinite-love-universe-design.md`

## Global Constraints
- English only, original lines; no cliché, childish or repetitive messages.
- Roses: Passion, Desire, Admiration, Devotion, Eternal Love.
- Pure black background; deep crimson, burgundy, soft pink, subtle violet.
- No ecommerce, accounts, gift creation or navigation.

## Review Focus
- Zooming into black space: the view drifts toward the nearest words.
- Very deep zoom and back out: no jitter, same words on return (tested in camera and glyph tests).
- Window resize / phone rotation: view stays centred.
- Extreme wheel deltas: zoom step is clamped.
- Pinch ending with one finger still down: no jump.

### Task 1: Camera
**Files:** `src/camera.js`, `tests/camera.test.js`
**Produces:** `createCamera(x,y,k)`, `zoomAt(cam,dx,dy,factor)`, `pan(cam,dx,dy)` (screen px from centre), `enter(cam,node)`, `exit(cam)`, `rebase(cam,childrenOf,halfW,halfH)`, `frameOf(cam,depth)`, `compose(m,node)`. Node: `{x,y,s,r}`, local box 100×100.
- [ ] Tests: zoom keeps the point under the pointer; enter/exit round-trips; rebase leaves screen positions unchanged.
- [ ] Implement; `node --test` passes; commit.

### Task 2: Verses and ink
**Files:** `src/verses.js`, `src/ink.js`, `src/glyphs.js`, `tests/glyphs.test.js`
**Produces:** `THEMES`, `mix(seed,i)`, `stream(theme,seed)`, `runsFromMask(mask,size,bands)`, `childrenOf(node)`.
- [ ] Tests: runs found in a synthetic mask; children deterministic and inside the parent box.
- [ ] Implement; tests pass; commit.

### Task 3: Bouquet, rendering, input
**Files:** `index.html`, `src/{bouquet,reveal,render,sky,input,main}.js`
**Produces:** `buildBouquet(measure) -> {groups}`, `reveal(px) -> {solid,inner}`, `draw(ctx,scene,cam,view)`.
- [ ] Implement; check in browser at overview, petal, letter and deeper levels; wheel, drag, pinch; no console errors; commit.
- [ ] Hand `reveal()` to the user as their contribution (working default in place).
