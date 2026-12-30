'use strict';
// What Discord and discord.js 14.28/14.29 changed, and the popups of mentions that
// only the text carries.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { render, tags } = require('./helpers/html');
const { at, IDS, USERS } = require('./helpers/world');

const V2 = 1 << 15;
const GONE = '1100000000000099999';
const text = (content) => ({ type: 10, content });
const count = (html, needle) => html.split(needle).length - 1;

test('a mention that message.mentions leaves out still has a profile', async (t) => {
    // The welcome card of a ticket, edited with allowedMentions: { parse: [] }.
    const { data } = await render(t, (w) => [w.message({
        authorKey: 'bot', flags: V2, mentions: [],
        components: [{ type: 17, components: [text(`Hey <@${IDS.alice}>, see <#${IDS.otherChannel}> or ask <@&${IDS.roleVip}>`)] }],
    })]);
    assert.equal(data.users[IDS.alice].displayName, 'Ally');
    assert.ok(data.users[IDS.alice].roles.length > 0, 'built from the guild member');
    assert.equal(data.profiles[IDS.alice].author, 'Ally');
    assert.equal(data.roles[IDS.roleVip].name, 'VIP');
    assert.equal(data.channels[IDS.otherChannel].name, 'general');
});

test('mentions are found wherever a pill is rendered, and only there', async (t) => {
    const places = {
        content: { content: `<@${IDS.bob}>` },
        embed: { embeds: [{ type: 'rich', description: `<@!${IDS.bob}>` }] },
        field: { embeds: [{ type: 'rich', fields: [{ name: 'by', value: `<@${IDS.bob}>` }] }] },
        section: { flags: V2, components: [{ type: 9, components: [text(`<@${IDS.bob}>`)], accessory: { type: 2, style: 1, label: 'x', custom_id: 'x' } }] },
        collapsible: { flags: V2, components: [{ type: 24, items: [{ label: 'row', components: [text(`<@${IDS.bob}>`)] }] }] },
        'component embed': { embeds: [{ type: 'components', components: [{ type: 17, components: [text(`<@${IDS.bob}>`)] }] }] },
    };
    for (const [place, message] of Object.entries(places)) {
        const { data, body } = await render(t, (w) => [w.message({ authorKey: 'bot', ...message })]);
        assert.ok(body.includes(`data-mention-id="${IDS.bob}"`), `${place}: no pill`);
        assert.equal(data.users[IDS.bob]?.username, 'bob', `${place}: no profile`);
    }
    const { data } = await render(t, (w) => [w.message({ authorKey: 'bot', content: `\`<@${IDS.bob}>\`\n\`\`\`\n<@${IDS.carol}>\n\`\`\`` })]);
    assert.deepEqual(Object.keys(data.users), [IDS.botUser], 'code is no mention');
});

test('someone only mentioned is no participant, whoever wrote is', async (t) => {
    const { data } = await render(t, (w) => [w.message({ content: `<@${IDS.bob}> <@${IDS.alice}>` })]);
    assert.equal(data.users[IDS.bob].mentionOnly, true);
    assert.equal(data.users[IDS.alice].mentionOnly, undefined);
});

test('the member of an unknown mentioned user is fetched once, and a failure costs nothing else', async (t) => {
    const asked = [];
    const { data, body } = await render(t, (w) => {
        const joined = { ...USERS.stranger, id: '1100000000000088888', username: 'late', global_name: 'Late' };
        w.guild.members.fetch = async (id) => {
            asked.push(id);
            if (id !== joined.id) throw new Error('Unknown Member');
            return w.guild.members._add({ user: joined, nick: 'Latecomer', roles: [IDS.roleVip], joined_at: '2024-01-01T00:00:00.000Z' });
        };
        w.client.users.fetch = async (id) => w.client.users.cache.get(id) ?? Promise.reject(new Error('Unknown User'));
        return [w.message({ content: `<@${joined.id}> <@${joined.id}> <@${GONE}>` }), w.message({ content: `<@${GONE}>` })];
    });
    assert.deepEqual(asked.sort(), ['1100000000000088888', GONE].sort());
    assert.equal(data.users['1100000000000088888'].displayName, 'Latecomer');
    assert.equal(data.users[GONE], undefined);
    assert.equal(count(body, '@user-099999'), 2, 'the pill still names what it can');
});

test('a flood of made-up mentions costs a bounded number of requests', async (t) => {
    const ids = Array.from({ length: 140 }, (_, i) => String(1200000000000000000n + BigInt(i)));
    let members = 0;
    let running = 0;
    let most = 0;
    const lookUp = async (result) => {
        most = Math.max(most, ++running);
        await new Promise((resolve) => { setImmediate(resolve); });
        running--;
        return result();
    };
    const { data } = await render(t, (w) => {
        w.guild.members.fetch = () => { members++; return lookUp(() => { throw new Error('Unknown Member'); }); };
        w.client.users.fetch = (id) => lookUp(() => w.client.users._add({ ...USERS.stranger, id }));
        return [w.message({ content: ids.map((id) => `<@${id}>`).join('') })];
    });
    assert.equal(members, 50);
    assert.ok(most <= 5, `${most} lookups at once`);
    assert.ok(ids.every((id) => data.users[id]), 'everyone still has a popup');
});

test('own resolvers are used, asked once per id, and no member is fetched behind their back', async (t) => {
    const asked = [];
    const { data, body } = await render(t, (w) => {
        w.guild.members.fetch = () => assert.fail('fetched a member');
        return [w.message({ content: `<@${GONE}> <@${GONE}>` })];
    }, { callbacks: { resolveUser: (id) => { asked.push(id); return { id, username: 'archived', displayName: 'Archived' }; } } });
    assert.deepEqual(asked, [GONE]);
    assert.equal(data.users[GONE].username, 'archived');
    assert.equal(count(body, '@Archived'), 2);
    const thrown = await render(t, (w) => [w.message({ content: `<@${GONE}>` })], { callbacks: { resolveUser: () => { throw new Error('boom'); } } });
    assert.ok(thrown.body.includes('@user-099999'));
});

test('no popup data about a channel of another server', async (t) => {
    const { data } = await render(t, (w) => [w.message({ content: `<#${GONE}>` })], {
        callbacks: { resolveChannel: (id) => ({ id, name: 'their-secret', guildId: IDS.otherGuild, isDMBased: () => false }) },
    });
    assert.equal(data.channels[GONE], undefined);
});

test('a channel hidden from the bot shows "No access" instead of ___hidden___', async (t) => {
    const { html, body, data } = await render(t, (w) => {
        w.client.channels._add({ id: GONE, type: 0, guild_id: IDS.guild, name: '___hidden___', position: 3, permission_overwrites: [], flags: 1 << 17 }, w.guild);
        return [w.message({ content: `<#${GONE}>` })];
    }, { language: 'de' });
    assert.ok(body.includes('#Kein Zugriff'));
    assert.ok(!html.includes('___hidden___'));
    assert.equal(data.channels[GONE], undefined);
});

test('UserFlags.None is no badge', async (t) => {
    const { data } = await render(t, (w) => [w.message({}), w.message({ authorKey: 'verifiedBot' })]);
    assert.deepEqual(data.users[IDS.alice].flags, []);
    assert.deepEqual(data.users[IDS.verifiedBot].flags, ['VerifiedBot']);
});

test('an edited message says so once, behind its text', async (t) => {
    const { body } = await render(t, (w) => [w.message({ content: 'changed my mind', edited_timestamp: at(0, 12, 5).toISOString() })]);
    assert.equal(count(body, '(edited)'), 1);
    assert.ok(body.lastIndexOf('changed my mind') < body.indexOf('dht-edit-marker'));
    assert.ok(!tags(body, 'discord-message')[0].has('edited'), 'the component would add a second one');
});

test('collapsible rows keep their state and content; the media in them counts', async (t) => {
    const { body } = await render(t, (w) => [w.message({
        flags: V2,
        components: [{ type: 24, items: [
            { label: 'One', expanded: true, components: [text('first')] },
            { label: 'Two', description: 'hint', components: [text('second'), { type: 12, items: [{ media: { url: 'https://example.com/a.png' } }] }] },
        ] }],
    })]);
    const rows = tags(body, 'details').filter((row) => row.get('class') === 'dht-collapsible-item');
    assert.deepEqual(rows.map((row) => row.has('open')), [true, false]);
    for (const part of ['One', 'first', 'Two', 'hint', 'second', 'https://example.com/a.png']) assert.ok(body.includes(part), part);
    assert.equal(tags(body, 'discord-message')[0].get('data-has-image'), 'true');
});

test('a discord.js that does not know the new types yet loses nothing', async (t) => {
    // Before 14.29 an unknown component is a bare Component: only `type` and `data`.
    const bare = (data) => ({ type: data.type, data });
    const { body, data } = await render(t, (w) => {
        const message = w.message({ authorKey: 'bot', flags: V2 });
        message.components = [
            bare({ type: 24, items: [{ label: 'Row', expanded: true, components: [text(`hi <@${IDS.bob}>`)] }] }),
            { type: 1, components: [bare({ type: 25, groups: [{ label: 'Group', components: [{ type: 26, label: 'Entry', custom_id: 'e' }] }] })] },
        ];
        return [message];
    });
    for (const part of ['Row', 'Group', 'Entry']) assert.ok(body.includes(part), part);
    assert.equal(data.users[IDS.bob].username, 'bob');
});

test('links in menus and audio previews never run anything', async (t) => {
    const { body } = await render(t, (w) => [w.message({
        flags: V2,
        components: [{ type: 1, components: [{ type: 25, groups: [{ components: [{ type: 26, style: 3, label: 'bad', url: 'javascript:alert(1)' }, { type: 26, style: 3, label: 'good', url: 'https://example.com/ok' }] }] }] }],
    }), w.message({ embeds: [{ type: 'audio', title: 'bad', audio: { url: 'javascript:alert(1)' } }] })]);
    assert.ok(!/(href|src)="javascript:/i.test(body));
    assert.deepEqual(tags(body, 'a').map((a) => a.get('href')), ['https://example.com/ok']);
    assert.equal(tags(body, 'audio').length, 0);
});

test('the timestamp styles s and S are dates, not text', async (t) => {
    const { body } = await render(t, (w) => [w.message({ content: 'a <t:1700000000:s> b <t:1700000000:S> c `<t:1700000000:s>`' })]);
    assert.ok(body.includes('11/14/2023, 10:13 PM<'));
    assert.ok(body.includes('11/14/2023, 10:13:20 PM<'));
    assert.equal(count(body, '>&lt;t:1700000000:s&gt;<'), 1, 'inside code it stays as typed');
});

test('the join message of a bot names who added it', async (t) => {
    const { body, data } = await render(t, (w) => [
        w.message({ type: 7, authorKey: 'bot', extra: { actor: w.client.users._add(USERS.bob) } }),
        w.message({ type: 7, authorKey: 'carol' }),
    ]);
    assert.equal(count(body, 'added by'), 1);
    assert.ok(body.includes(`data-mention-id="${IDS.bob}"`));
    assert.equal(data.users[IDS.bob].username, 'bob');
});
