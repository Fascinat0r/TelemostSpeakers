.PHONY: install dev-chrome dev-firefox test test-unit test-dom test-e2e \
        lint typecheck build build-chrome build-firefox \
        zip zip-chrome zip-firefox release-check clean

# ── Development ─────────────────────────────────────────────────────────────

install:
	pnpm install

dev-chrome:
	pnpm dev:chrome

dev-firefox:
	pnpm dev:firefox

# ── Quality ──────────────────────────────────────────────────────────────────

typecheck:
	pnpm typecheck

lint:
	pnpm lint

test: test-unit test-dom

test-unit:
	pnpm test:unit

test-dom:
	pnpm test:dom

test-e2e:
	pnpm test:e2e

# ── Build ─────────────────────────────────────────────────────────────────────

build: build-chrome build-firefox

build-chrome:
	pnpm build:chrome

build-firefox:
	pnpm build:firefox

# ── Package ───────────────────────────────────────────────────────────────────

zip: zip-chrome zip-firefox

zip-chrome:
	pnpm zip:chrome

zip-firefox:
	pnpm zip:firefox

# ── Release ───────────────────────────────────────────────────────────────────

release-check: typecheck lint test build
	@echo "Release check passed ✓"

# ── Clean ─────────────────────────────────────────────────────────────────────

clean:
	rm -rf dist .wxt node_modules/.cache