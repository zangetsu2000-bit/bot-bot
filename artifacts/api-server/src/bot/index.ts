import {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  Events,
  REST,
  Routes,
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
} from "discord.js";
import { db, balancesTable, dailyTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "../lib/logger";

const MIN_BET = 1;
const START_BALANCE = 1000;
const DAILY_AMOUNT = 500;
const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const SYMBOLS = ["🍒", "🍋", "🍊", "🍇", "🔔", "💎", "7️⃣"];

async function getBalance(userId: string): Promise<number> {
  const row = await db.select().from(balancesTable).where(eq(balancesTable.userId, userId)).limit(1);
  return row[0]?.balance ?? START_BALANCE;
}

async function setBalance(userId: string, amount: number): Promise<void> {
  await db
    .insert(balancesTable)
    .values({ userId, balance: amount })
    .onConflictDoUpdate({ target: balancesTable.userId, set: { balance: amount } });
}

async function getLastClaim(userId: string): Promise<number> {
  const row = await db.select().from(dailyTable).where(eq(dailyTable.userId, userId)).limit(1);
  return row[0]?.lastClaim ?? 0;
}

async function setLastClaim(userId: string, timestamp: number): Promise<void> {
  await db
    .insert(dailyTable)
    .values({ userId, lastClaim: timestamp })
    .onConflictDoUpdate({ target: dailyTable.userId, set: { lastClaim: timestamp } });
}

const commands = [
  new SlashCommandBuilder()
    .setName("balance")
    .setDescription("Проверить баланс монет"),

  new SlashCommandBuilder()
    .setName("slot")
    .setDescription("Сыграть в слот-машину")
    .addIntegerOption((opt) =>
      opt
        .setName("ставка")
        .setDescription("Сумма ставки (монеты)")
        .setRequired(true)
        .setMinValue(MIN_BET)
    ),

  new SlashCommandBuilder()
    .setName("daily")
    .setDescription(`Получить ежедневное пополнение баланса (+${DAILY_AMOUNT} монет)`),

  new SlashCommandBuilder()
    .setName("give")
    .setDescription("Выдать монеты игроку (только для администраторов)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addUserOption((opt) =>
      opt.setName("игрок").setDescription("Кому выдать монеты").setRequired(true)
    )
    .addIntegerOption((opt) =>
      opt
        .setName("сумма")
        .setDescription("Количество монет (можно отрицательное для снятия)")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("top")
    .setDescription("Рейтинг богатейших игроков (топ-10)"),

  new SlashCommandBuilder()
    .setName("help")
    .setDescription("Показать список команд"),
].map((c) => c.toJSON());

async function handleTop(interaction: ChatInputCommandInteraction): Promise<void> {
  const rows = await db
    .select()
    .from(balancesTable)
    .orderBy(balancesTable.balance)
    .limit(10);

  const sorted = rows.sort((a, b) => b.balance - a.balance);

  if (sorted.length === 0) {
    await interaction.reply({ content: "📭 Пока нет данных о балансах.", ephemeral: true });
    return;
  }

  const medals = ["🥇", "🥈", "🥉"];
  const lines = sorted.map(({ userId, balance }, i) => {
    const medal = medals[i] ?? `**${i + 1}.**`;
    return `${medal} <@${userId}> — **${balance}** монет`;
  });

  const embed = new EmbedBuilder()
    .setTitle("🏆 Рейтинг богатейших игроков")
    .setDescription(lines.join("\n"))
    .setColor(0xf1c40f)
    .setFooter({ text: `Всего игроков: ${sorted.length}` });

  await interaction.reply({ embeds: [embed] });
}

async function handleGive(interaction: ChatInputCommandInteraction): Promise<void> {
  const target = interaction.options.getUser("игрок", true);
  const amount = interaction.options.getInteger("сумма", true);

  if (target.bot) {
    await interaction.reply({ content: "❌ Нельзя выдавать монеты ботам.", ephemeral: true });
    return;
  }

  const currentBal = await getBalance(target.id);
  const newBal = Math.max(0, currentBal + amount);
  await setBalance(target.id, newBal);

  const action = amount >= 0 ? `+${amount}` : `${amount}`;
  const color = amount >= 0 ? 0x2ecc71 : 0xe74c3c;
  const icon = amount >= 0 ? "➕" : "➖";

  const embed = new EmbedBuilder()
    .setTitle(`${icon} Баланс изменён`)
    .setDescription(
      `Игрок: <@${target.id}>\n` +
      `Изменение: **${action}** монет\n` +
      `Новый баланс: **${newBal}** монет`
    )
    .setFooter({ text: `Выдал: ${interaction.user.username}` })
    .setColor(color);

  await interaction.reply({ embeds: [embed] });
}

async function handleBalance(interaction: ChatInputCommandInteraction): Promise<void> {
  const bal = await getBalance(interaction.user.id);
  const embed = new EmbedBuilder()
    .setTitle("💰 Ваш баланс")
    .setDescription(`У вас **${bal}** монет.`)
    .setColor(0x2ecc71);
  await interaction.reply({ embeds: [embed] });
}

async function handleDaily(interaction: ChatInputCommandInteraction): Promise<void> {
  const userId = interaction.user.id;
  const lastClaim = await getLastClaim(userId);
  const now = Date.now();
  const remaining = lastClaim + DAILY_COOLDOWN_MS - now;

  if (remaining > 0) {
    const hours = Math.floor(remaining / (1000 * 60 * 60));
    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
    const embed = new EmbedBuilder()
      .setTitle("⏳ Ежедневный бонус")
      .setDescription(
        `Вы уже получили бонус сегодня.\n` +
        `Следующий доступен через **${hours} ч ${minutes} мин**.`
      )
      .setColor(0x95a5a6);
    await interaction.reply({ embeds: [embed], ephemeral: true });
    return;
  }

  const bal = await getBalance(userId);
  const newBal = bal + DAILY_AMOUNT;
  await setBalance(userId, newBal);
  await setLastClaim(userId, now);

  const embed = new EmbedBuilder()
    .setTitle("🎁 Ежедневный бонус получен!")
    .setDescription(
      `Вы получили **+${DAILY_AMOUNT}** монет!\n` +
      `💰 Ваш баланс: **${newBal}** монет.`
    )
    .setFooter({ text: "Возвращайтесь завтра за новым бонусом!" })
    .setColor(0x9b59b6);
  await interaction.reply({ embeds: [embed] });
}

async function handleSlot(interaction: ChatInputCommandInteraction): Promise<void> {
  const bet = interaction.options.getInteger("ставка", true);
  const userId = interaction.user.id;
  const bal = await getBalance(userId);

  if (bet > bal) {
    await interaction.reply({
      content: `❌ Недостаточно средств. Ваш баланс: **${bal}** монет.\nПолучите бесплатные монеты командой \`/daily\`.`,
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply();

  for (let i = 0; i < 3; i++) {
    const temp = Array.from({ length: 3 }, () => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]);
    await new Promise((r) => setTimeout(r, 500));
    await interaction.editReply(`🎰 **Крутим слоты...**\n\`${temp[0]} ${temp[1]} ${temp[2]}\``);
  }

  await new Promise((r) => setTimeout(r, 300));

  const rand = Math.random();
  let result: string[];
  let newBal: number;
  let title: string;
  let desc: string;
  let color: number;

  if (rand < 0.40) {
    const sym = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]!;
    result = [sym, sym, sym];
    newBal = bal + bet;
    title = "🎰 ДЖЕКПОТ! 🎰";
    desc =
      `Выпало: \`${result[0]} ${result[1]} ${result[2]}\`\n` +
      `🎉 **Поздравляем! Три одинаковых!** Вы выиграли **×2**!\n` +
      `💰 Ваш баланс: **${newBal}** монет.`;
    color = 0xf1c40f;
  } else if (rand < 0.70) {
    const sym1 = SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]!;
    const others = SYMBOLS.filter((s) => s !== sym1);
    const sym2 = others[Math.floor(Math.random() * others.length)]!;
    result = [sym1, sym1, sym2].sort(() => Math.random() - 0.5);
    newBal = bal - bet;
    title = "🎰 НЕ ПОВЕЗЛО 🎰";
    desc =
      `Выпало: \`${result[0]} ${result[1]} ${result[2]}\`\n` +
      `😢 Два одинаковых, но для победы нужно три.\n` +
      `💰 Ставка **проиграна**. Ваш баланс: **${newBal}** монет.`;
    color = 0xe67e22;
  } else {
    result = [...SYMBOLS].sort(() => Math.random() - 0.5).slice(0, 3);
    newBal = bal - bet;
    title = "🎰 НЕ ПОВЕЗЛО 🎰";
    desc =
      `Выпало: \`${result[0]} ${result[1]} ${result[2]}\`\n` +
      `😢 Все разные — ставка **проиграна**.\n` +
      `💰 Ваш баланс: **${newBal}** монет.`;
    color = 0xe74c3c;
  }

  await setBalance(userId, newBal);

  const embed = new EmbedBuilder().setTitle(title).setDescription(desc).setColor(color);
  await interaction.editReply({ content: "", embeds: [embed] });
}

async function handleHelp(interaction: ChatInputCommandInteraction): Promise<void> {
  const embed = new EmbedBuilder()
    .setTitle("🎮 Команды бота")
    .setDescription(
      [
        "`/balance` — проверить баланс",
        "`/daily` — ежедневное пополнение (+500 монет)",
        "`/slot <ставка>` — сыграть в слоты",
        "`/give <игрок> <сумма>` — выдать монеты (только админы)",
        "`/top` — рейтинг богатейших игроков",
        "`/help` — показать это меню",
      ].join("\n")
    )
    .addFields({
      name: "Шансы слотов",
      value:
        "🟡 **Джекпот** (3 одинаковых) — выигрыш ×2 — шанс 40%\n" +
        "🟠 **Два одинаковых** — потеря ставки — шанс 30%\n" +
        "🔴 **Все разные** — потеря ставки — шанс 30%",
    })
    .setColor(0x3498db);
  await interaction.reply({ embeds: [embed] });
}

export function startBot(): void {
  const token = process.env["DISCORD_TOKEN"];
  if (!token) {
    logger.warn("DISCORD_TOKEN не задан — бот не запущен");
    return;
  }

  const client = new Client({ intents: [GatewayIntentBits.Guilds] });

  client.once(Events.ClientReady, async (c) => {
    logger.info({ tag: c.user.tag }, "Бот готов! Регистрируем команды...");

    const rest = new REST().setToken(token);
    try {
      await rest.put(Routes.applicationCommands(c.user.id), { body: commands });
      logger.info("Слэш-команды зарегистрированы глобально");

      const guildIds = c.guilds.cache.map((g) => g.id);
      await Promise.all(
        guildIds.map((guildId) =>
          rest.put(Routes.applicationGuildCommands(c.user.id, guildId), { body: commands })
        )
      );
      logger.info({ guilds: guildIds.length }, "Слэш-команды зарегистрированы на серверах");
    } catch (err) {
      logger.error({ err }, "Ошибка при регистрации команд");
    }
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    try {
      if (interaction.commandName === "balance") {
        await handleBalance(interaction);
      } else if (interaction.commandName === "slot") {
        await handleSlot(interaction);
      } else if (interaction.commandName === "daily") {
        await handleDaily(interaction);
      } else if (interaction.commandName === "give") {
        await handleGive(interaction);
      } else if (interaction.commandName === "top") {
        await handleTop(interaction);
      } else if (interaction.commandName === "help") {
        await handleHelp(interaction);
      }
    } catch (err) {
      logger.error({ err }, "Ошибка при обработке команды");
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: "❌ Произошла ошибка.", ephemeral: true });
      }
    }
  });

  client.login(token).catch((err: unknown) => {
    logger.error({ err }, "Не удалось войти в Discord");
  });
}
