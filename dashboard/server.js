const path = require("path");
const express = require("express");
const { ChannelType, PermissionFlagsBits } = require("discord.js");
const { PRESETS } = require("../permissions-preset.js");

function parseList(input) {
  if (!input || typeof input !== "string") return [];
  return input
    .split(/(?:(?:^|[\s,])\d+\.\s*|[\n,])/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function parseColors(input) {
  if (!input || typeof input !== "string") return [];
  return input
    .split(/[\s,\n]+/)
    .map((c) => c.trim())
    .filter((c) => c.length > 0)
    .map((c) => {
      const hex = c.startsWith("#") ? c : `#${c}`;
      if (/^#[A-Fa-f0-9]{6}$/.test(hex)) return hex;
      if (/^#[A-Fa-f0-9]{3}$/.test(hex)) {
        return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
      }
      return null;
    });
}

function startDashboard(client, port = process.env.PORT || 3000) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, "public")));

  app.get("/api/status", (req, res) => {
    res.json({
      ready: client.isReady(),
      tag: client.user ? client.user.tag : null,
      guildsCount: client.guilds.cache.size,
    });
  });

  app.get("/api/presets", (req, res) => {
    const list = Object.entries(PRESETS).map(([key, value]) => ({
      key,
      name: value.name,
      description: value.description,
    }));
    res.json(list);
  });

  app.get("/api/guilds", (req, res) => {
    if (!client.isReady()) {
      return res.status(503).json({ error: "Bot jeszcze się uruchamia..." });
    }
    const guilds = client.guilds.cache.map((g) => ({
      id: g.id,
      name: g.name,
      icon: g.iconURL({ size: 128 }) || null,
      memberCount: g.memberCount,
    }));
    res.json(guilds);
  });

  app.get("/api/guilds/:id/overview", async (req, res) => {
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild)
      return res.status(404).json({ error: "Nie znaleziono serwera." });

    try {
      const [channelsCol, rolesCol] = await Promise.all([
        guild.channels.fetch(),
        guild.roles.fetch(),
      ]);

      const channels = [];
      const categories = [];

      for (const [, ch] of channelsCol) {
        if (!ch) continue;
        const item = {
          id: ch.id,
          name: ch.name,
          type: ch.type,
          parentId: ch.parentId || null,
          position: ch.position ?? 0,
        };
        if (ch.type === ChannelType.GuildCategory) {
          categories.push(item);
        } else if (
          ch.type === ChannelType.GuildText ||
          ch.type === ChannelType.GuildVoice ||
          ch.type === ChannelType.GuildAnnouncement ||
          ch.type === ChannelType.GuildForum
        ) {
          channels.push(item);
        }
      }

      const roles = [...rolesCol.values()]
        .filter((r) => r && r.id !== guild.id)
        .sort((a, b) => b.position - a.position)
        .map((r) => ({
          id: r.id,
          name: r.name,
          color: r.hexColor,
          managed: r.managed,
          editable: r.editable,
        }));

      res.json({
        guild: {
          id: guild.id,
          name: guild.name,
          icon: guild.iconURL({ size: 128 }),
        },
        categories: categories.sort((a, b) => a.position - b.position),
        channels: channels.sort((a, b) => a.position - b.position),
        roles,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/guilds/:id/channels", async (req, res) => {
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild)
      return res.status(404).json({ error: "Nie znaleziono serwera." });

    const { lista, categoryId, isVoice } = req.body;
    const channelNames = parseList(lista).map((n) =>
      n.toLowerCase().replace(/\s+/g, "-"),
    );
    if (channelNames.length === 0) {
      return res
        .status(400)
        .json({ error: "Nie wykryłem żadnych nazw kanałów." });
    }

    const channelType = isVoice
      ? ChannelType.GuildVoice
      : ChannelType.GuildText;
    const created = [];
    const failed = [];

    for (const name of channelNames) {
      try {
        const opts = { name, type: channelType };
        if (categoryId) opts.parent = categoryId;
        const ch = await guild.channels.create(opts);
        created.push(ch.name);
      } catch {
        failed.push(name);
      }
    }

    res.json({ created, failed });
  });

  app.delete("/api/guilds/:id/channels", async (req, res) => {
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild)
      return res.status(404).json({ error: "Nie znaleziono serwera." });

    const { lista, deleteAll, safeChannelId } = req.body || {};
    const allChannels = await guild.channels.fetch();

    if (deleteAll) {
      let deletedCount = 0;
      for (const [, ch] of allChannels) {
        if (!ch) continue;
        if (
          ch.type !== ChannelType.GuildText &&
          ch.type !== ChannelType.GuildVoice
        )
          continue;
        if (safeChannelId && ch.id === safeChannelId) continue;
        try {
          await ch.delete();
          deletedCount++;
        } catch {
          // pominięto kanał bez uprawnień
        }
      }
      return res.json({ deletedCount });
    }

    const targets = parseList(lista);
    if (targets.length === 0) {
      return res
        .status(400)
        .json({
          error: "Podaj listę kanałów lub zaznacz usunięcie wszystkich.",
        });
    }

    const deleted = [];
    const failed = [];

    for (const rawTarget of targets) {
      const cleanId = rawTarget.replace(/[<#>]/g, "").trim();
      const lower = rawTarget.toLowerCase();
      const slug = lower.replace(/\s+/g, "-");
      const found = allChannels.find(
        (ch) =>
          ch &&
          (ch.id === cleanId ||
            ch.name.toLowerCase() === lower ||
            ch.name.toLowerCase() === slug),
      );

      if (!found) {
        failed.push(rawTarget);
        continue;
      }
      if (safeChannelId && found.id === safeChannelId) {
        failed.push(`${found.name} (chroniony)`);
        continue;
      }
      try {
        await found.delete();
        deleted.push(found.name);
      } catch {
        failed.push(found.name);
      }
    }

    res.json({ deleted, failed });
  });

  app.post("/api/guilds/:id/roles", async (req, res) => {
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild)
      return res.status(404).json({ error: "Nie znaleziono serwera." });

    const { role, kolory } = req.body || {};
    const roleNames = parseList(role);
    const colorsList = parseColors(kolory);

    if (roleNames.length === 0) {
      return res.status(400).json({ error: "Nie wykryłem żadnych nazw ról." });
    }

    const created = [];
    const failed = [];

    for (let i = 0; i < roleNames.length; i++) {
      const roleName = roleNames[i];
      const color = colorsList[i] || null;
      try {
        const opts = { name: roleName };
        if (color) opts.color = color;
        const createdRole = await guild.roles.create(opts);
        created.push({ name: createdRole.name, color: color || "domyślny" });
      } catch {
        failed.push(roleName);
      }
    }

    res.json({ created, failed });
  });

  app.delete("/api/guilds/:id/roles", async (req, res) => {
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild)
      return res.status(404).json({ error: "Nie znaleziono serwera." });

    const { lista, deleteAll, safeRoleId } = req.body || {};
    const allRoles = await guild.roles.fetch();

    if (deleteAll) {
      let deletedCount = 0;
      for (const [, r] of allRoles) {
        if (!r || r.id === guild.id || r.managed || !r.editable) continue;
        if (safeRoleId && r.id === safeRoleId) continue;
        try {
          await r.delete();
          deletedCount++;
        } catch {
          // pominięto rolę
        }
      }
      return res.json({ deletedCount });
    }

    const targets = parseList(lista);
    if (targets.length === 0) {
      return res
        .status(400)
        .json({ error: "Podaj listę ról lub zaznacz usunięcie wszystkich." });
    }

    const deleted = [];
    const failed = [];

    for (const target of targets) {
      const clean = target.replace(/[<@&>]/g, "").toLowerCase();
      const found = allRoles.find(
        (r) => r && (r.id === clean || r.name.toLowerCase() === clean),
      );

      if (!found) {
        failed.push(target);
        continue;
      }
      if (found.id === guild.id || found.managed || !found.editable) {
        failed.push(`${found.name} (systemowa/brak uprawnień)`);
        continue;
      }
      if (safeRoleId && found.id === safeRoleId) {
        failed.push(`${found.name} (chroniona)`);
        continue;
      }
      try {
        await found.delete();
        deleted.push(found.name);
      } catch {
        failed.push(found.name);
      }
    }

    res.json({ deleted, failed });
  });

  app.post("/api/guilds/:id/permissions-preset", async (req, res) => {
    const guild = client.guilds.cache.get(req.params.id);
    if (!guild)
      return res.status(404).json({ error: "Nie znaleziono serwera." });

    const {
      presetKey,
      adminRoleId,
      memberRoleId,
      channelId,
      syncChildren = true,
    } = req.body || {};
    const preset = PRESETS[presetKey];
    if (!preset)
      return res
        .status(400)
        .json({ error: "Nieprawidłowy szablon uprawnień." });

    const adminRole = guild.roles.cache.get(adminRoleId);
    const memberRole = guild.roles.cache.get(memberRoleId);
    const targetChannel = guild.channels.cache.get(channelId);

    if (!adminRole || !memberRole || !targetChannel) {
      return res
        .status(400)
        .json({
          error:
            "Wybierz poprawną rolę Admina, rolę Członka oraz kanał/kategorię.",
        });
    }

    const botMember = guild.members.me;
    if (
      !botMember
        .permissionsIn(targetChannel)
        .has(PermissionFlagsBits.ManageRoles)
    ) {
      return res.status(403).json({
        error:
          "Bot nie ma uprawnienia Zarządzanie rolami/uprawnieniami na tym kanale.",
      });
    }

    try {
      const overwrites = preset.apply(guild, adminRole, memberRole);
      await targetChannel.permissionOverwrites.set(overwrites);

      let syncedCount = 0;
      if (targetChannel.type === ChannelType.GuildCategory && syncChildren) {
        const children = guild.channels.cache.filter(
          (ch) => ch.parentId === targetChannel.id,
        );
        for (const [, child] of children) {
          try {
            await child.lockPermissions();
            syncedCount++;
          } catch {
            // pominięto kanał
          }
        }
      }

      res.json({
        ok: true,
        presetName: preset.name,
        channelName: targetChannel.name,
        syncedCount,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.listen(port, () => {
    console.log(
      `🌐 Panel WWW (Dashboard) działa pod adresem: http://localhost:${port}`,
    );
  });

  return app;
}

module.exports = { startDashboard };
