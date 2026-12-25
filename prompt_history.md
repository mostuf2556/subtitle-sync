
---

### Prompt 256: Four Serial Fixes — Per-Word Criteria Left Column, Max Words = 10, Web Auto-Scroll, and Uncalculated Cell Color Pattern
```
1. per word criteria - is not showing the correct text on the left column, it just duplicated the text in the default language from the right column.
2. fix the max number of words in a setntence to 10
3.auto-scroll subtitles is not working (tested on web)
4.subtitles table - it shows "translating" in all cells while its not the actually the status - use some other color pattern to show the cell is not calculated
```


### Prompt 257 (2026-12-18)
```
user mode vs developer mode - the user mode lacks language goals settings
```

### Prompt 258 (2026-12-19)
```
1. after subtitles were fetched - it should also tts-play is it fetched via server or via client.

2. when app initiatialized - detect device's tts status and alert if there is an issue. it seems that the tts sometimes works only after running the app again - why is it? can u fix it ?

3. user mode - it lacks add/remove language and comparison view.

4. user mode -  show future tts-play records and signify which records already played
```

### Prompt 259 (2026-12-24)
```
1. use distinct coloring per accordion type make it easier to spot and quickly using it

2. export localstorage settings should exclude video related info and include only user preferences

3. user should be able to duplicate, rename,select  and edit language goals profiles
```

### Prompt 260 (2026-12-24)
```
AGENTS.md - all use prefernces are to be saved to localstorage using auto-save mode
```

### Prompt 261 (2026-12-24)
```
api keys are to be saved persistently between app installs
```


### Prompt 262 (2026-12-24)
```
after clicking it once - enlarge the floating buttons for x=5 secods (configurable on settings)
Apply style changes to the selected element(s).
[AIS_METADATA_SECTION_START]
CSS selector 1: div#root:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(5) > button:nth-of-type(1)
CSS 1: {

}
[AIS_METADATA_SECTION_END]
```


### Prompt 263 (2026-12-24)
```
rm it
Apply style changes to the selected element(s).
[AIS_METADATA_SECTION_START]
CSS selector 1: div#root:nth-of-type(1) > div:nth-of-type(1) > header:nth-of-type(1) > div:nth-of-type(3) > div:nth-of-type(1) > div:nth-of-type(1)
CSS 1: {

}
CSS selector 2: div#root:nth-of-type(1) > div:nth-of-type(1) > header:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(1) > button#header-bg-diversity-toggle:nth-of-type(3)
CSS 2: {

}
[AIS_METADATA_SECTION_END]
```


### Prompt 264 (2026-12-24)
```
rm button
Apply style changes to the selected element(s).
[AIS_METADATA_SECTION_START]
CSS selector 1: div#root:nth-of-type(1) > div:nth-of-type(1) > header:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(1) > button#version-button:nth-of-type(1)
CSS 1: {

}
[AIS_METADATA_SECTION_END]
```


### Prompt 265 (2026-12-24)
```
mv under setting and put it on top
Apply style changes to the selected element(s).
[AIS_METADATA_SECTION_START]
CSS selector 1: div#root:nth-of-type(1) > div:nth-of-type(1) > header:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(1) > button#header-import-settings-button:nth-of-type(3)
CSS 1: {

}
CSS selector 2: div#root:nth-of-type(1) > div:nth-of-type(1) > header:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(1) > button#header-export-settings-button:nth-of-type(2)
CSS 2: {

}
CSS selector 3: div#root:nth-of-type(1) > div:nth-of-type(1) > header:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(1) > button#header-debug-mode-toggle:nth-of-type(1)
CSS 3: {

}
[AIS_METADATA_SECTION_END]
```


### Prompt 266 (2026-12-24)
```
use half the size of the floating play button and on touch - enlarge to 75 percent of it
Apply style changes to the selected element(s).
[AIS_METADATA_SECTION_START]
CSS selector 1: div#root:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(5) > button:nth-of-type(2) > svg:nth-of-type(1)
CSS 1: {

}
[AIS_METADATA_SECTION_END]
```


### Prompt 267 (2026-12-24)
```
rm
Apply style changes to the selected element(s).
[AIS_METADATA_SECTION_START]
CSS selector 1: div#root:nth-of-type(1) > div:nth-of-type(1) > header:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(2) > span:nth-of-type(1)
CSS 1: {

}
CSS selector 2: div#root:nth-of-type(1) > div:nth-of-type(1) > header:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(1) > a:nth-of-type(1) > span:nth-of-type(2)
CSS 2: {

}
[AIS_METADATA_SECTION_END]
```


### Prompt 268 (2026-12-24)
```
it should be presented as title and description. currently it separated
Apply style changes to the selected element(s).
[AIS_METADATA_SECTION_START]
CSS selector 1: div#root:nth-of-type(1) > div:nth-of-type(1) > header:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(2) > p:nth-of-type(1)
CSS 1: {

}
CSS selector 2: div#root:nth-of-type(1) > div:nth-of-type(1) > header:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(1) > h1:nth-of-type(1)
CSS 2: {

}
[AIS_METADATA_SECTION_END]
```


### Prompt 269 (2026-12-24)
```
1. use the filterted by default
2. upon fetch - show notification regarding how fetch was made (server/client , etc.)
```


### Prompt 270 (2026-12-24)
```
only label: language targets
Apply style changes to the selected element(s).
[AIS_METADATA_SECTION_START]
CSS selector 1: div#root:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(3) > div:nth-of-type(2) > div:nth-of-type(2) > details:nth-of-type(1) > div:nth-of-type(1) > div#stage-2-learning-goals-card:nth-of-type(1) > div:nth-of-type(3) > details:nth-of-type(1) > summary:nth-of-type(1) > div:nth-of-type(1) > span:nth-of-type(2)
CSS 1: {

}
[AIS_METADATA_SECTION_END]
```


### Prompt 271 (2026-12-24)
```
the "show more" is not required here
Apply style changes to the selected element(s).
[AIS_METADATA_SECTION_START]
CSS selector 1: div#root:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(3) > div:nth-of-type(2) > div:nth-of-type(2) > details:nth-of-type(1) > div:nth-of-type(1) > div#stage-2-learning-goals-card:nth-of-type(1) > div:nth-of-type(3) > button:nth-of-type(1)
CSS 1: {

}
CSS selector 2: div#root:nth-of-type(1) > div:nth-of-type(1) > div:nth-of-type(3) > div:nth-of-type(1) > div#accordion-stages-stepper:nth-of-type(1) > div:nth-of-type(2) > button:nth-of-type(1)
CSS 2: {

}
[AIS_METADATA_SECTION_END]
```
