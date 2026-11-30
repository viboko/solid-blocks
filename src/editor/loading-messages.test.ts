import {describe, expect, it} from 'vitest';
import {loadingMessages} from './loading-messages';

describe('loadingMessages', () => {
    it('names none of Scratch\'s characters', () => {
        for (const {message} of loadingMessages) {
            expect(message.defaultMessage).not.toMatch(/cat|gobo|nano|pico|giga|tera/i);
        }
    });

    it('keeps the editor\'s own ids, so that the messages keep their translations', () => {
        const ids = loadingMessages.map(({message}) => message.id);
        for (const id of ids) expect(id).toMatch(/^gui\.loader\.message\d+$/);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('keeps the rest of the editor\'s messages, with their weights', () => {
        expect(loadingMessages.map(({message, weight}) => [message.defaultMessage, weight])).toEqual([
            ['Creating blocks …', 70],
            ['Loading sprites …', 50],
            ['Loading sounds …', 50],
            ['Loading extensions …', 50],
            ['Preparing emojis …', 1]
        ]);
    });

    it('gives every message a chance of being picked', () => {
        for (const {weight} of loadingMessages) expect(weight).toBeGreaterThan(0);
    });
});
