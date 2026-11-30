# Download javascript-build
JAVASCRIPT_BUILD_DIR ?= ../javascript-build
define WGET
ifeq '$$(wildcard $(notdir $(1)))' ''
$$(info Downloading $(notdir $(1)))
$$(shell [ -f $(JAVASCRIPT_BUILD_DIR)/$(notdir $(1)) ] && cp $(JAVASCRIPT_BUILD_DIR)/$(notdir $(1)) . || $(call WGET_CMD, $(1)))
endif
endef
WGET_CMD = if command -v wget >/dev/null 2>&1; then wget -q -c $(1); else curl -f -Os $(1); fi
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/Makefile.base))
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/jsdoc.json))
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/eslint.config.js))


# The site is the repository - GitHub Pages serves the main branch - so there is nothing to publish (make gh-pages)
GHPAGES_SRC :=


# Include javascript-build
USE_JSDOM := 1
include Makefile.base


# The stock data tool is linted and covered too
ESLINT_ARGS := $(ESLINT_ARGS) tools/
C8_ARGS := $(C8_ARGS) --src tools/


clean:
	rm -rf Makefile.base jsdoc.json eslint.config.js


help:
	@echo '            [data|run]'


# Serve the application locally - http://localhost:8000/. The application is the repository's index.html, lib/, and
# data/ - there is no build.
.PHONY: run
run:
	python3 -m http.server


# The stock data, data/stocks.json - the monthly prices of the stock groups' stocks (data/groups.json), downloaded from
# Yahoo Finance (tools/data.js). Commit and push it to publish the latest month's prices.
.PHONY: data
data:
	$(NODE_SHELL) node --input-type=module -e "$$DATA_SCRIPT"


define DATA_SCRIPT
import {main} from './tools/data.js';
process.exitCode = await main({'dir': 'data', 'fetch': fetch, 'log': console.log, 'now': new Date(), 'retryDelay': 5000});
endef
export DATA_SCRIPT
