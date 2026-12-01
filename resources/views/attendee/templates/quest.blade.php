{{--
    Quest (quest.js): a "Things to do" card and a Checklist row. Slot
    conventions: resources/js/attendee/template.js.

    A Things to do card is a ticket: the icon and the quest on top, the actions
    torn off below a perforation. quest.js gives the toggle btn--primary (to do)
    or btn--outline (done); components/_quest-card.scss draws both states.
--}}

<template id="tpl-quest-thing">
    <div class="quest-card" data-slot="card">
        <div class="quest-card__head">
            <div class="quest-card__icon" aria-hidden="true" data-slot="icon"></div>
            <div class="quest-card__body">
                <h3 class="quest-card__title" data-slot="title"></h3>
                <p class="quest-card__desc" data-slot="desc"></p>
            </div>
        </div>
        <div class="quest-card__actions">
            <a class="btn btn--outline btn--compact quest-card__nav" data-slot="nav"><span data-slot="nav-label"></span><x-attendee.line-icon name="arrow-right" /></a>
            <button type="button" class="btn btn--compact quest-card__toggle" data-slot="toggle"></button>
        </div>
    </div>
</template>

<template id="tpl-quest-checklist-item">
    <label class="checklist__item" data-slot="item">
        <input type="checkbox" class="checklist__input" data-slot="input">
        <span class="checklist__text">
            <span class="checklist__label" data-slot="label"></span>
            <span class="checklist__desc" data-slot="desc"></span>
        </span>
    </label>
</template>
