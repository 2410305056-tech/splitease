const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 5000;
const DATA_FILE = path.join(__dirname, 'data.json');

app.use(cors());
app.use(express.json());

/**
 * Read all expenses from local JSON storage.
 * @returns {Array<object>}
 */
function readExpenses() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, '[]', 'utf8');
    return [];
  }
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  if (!raw.trim()) {
    return [];
  }
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : [];
}

/**
 * Persist expenses array to local JSON storage.
 * @param {Array<object>} expenses
 */
function writeExpenses(expenses) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(expenses, null, 2) + '\n', 'utf8');
}

/**
 * Normalize and deduplicate participant names.
 * @param {unknown} rawParticipants
 * @returns {string[]}
 */
function normalizeParticipants(rawParticipants) {
  const list = Array.isArray(rawParticipants)
    ? rawParticipants
    : typeof rawParticipants === 'string'
      ? rawParticipants.split(',')
      : [];

  const seen = new Set();
  const result = [];
  for (const entry of list) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/expenses', (_req, res) => {
  try {
    const expenses = readExpenses();
    res.json(expenses);
  } catch (err) {
    console.error('Failed to read expenses:', err);
    res.status(500).json({ error: 'Failed to load expenses.' });
  }
});

app.post('/api/expenses', (req, res) => {
  try {
    const { title, amount, paidBy, splitBetween } = req.body || {};

    const cleanTitle = typeof title === 'string' ? title.trim() : '';
    if (!cleanTitle) {
      return res.status(400).json({ error: 'Title is required.' });
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ error: 'Amount must be a positive number.' });
    }

    const cleanPaidBy = typeof paidBy === 'string' ? paidBy.trim() : '';
    if (!cleanPaidBy) {
      return res.status(400).json({ error: 'Paid by name is required.' });
    }

    const participants = normalizeParticipants(splitBetween);
    if (participants.length === 0) {
      return res.status(400).json({ error: 'At least one participant is required in splitBetween.' });
    }

    const newExpense = {
      id: `exp-${crypto.randomUUID().slice(0, 8)}`,
      title: cleanTitle,
      amount: Math.round(numericAmount * 100) / 100,
      paidBy: cleanPaidBy,
      splitBetween: participants,
      settled: false,
      createdAt: new Date().toISOString(),
    };

    const expenses = readExpenses();
    expenses.unshift(newExpense);
    writeExpenses(expenses);

    return res.status(201).json(newExpense);
  } catch (err) {
    console.error('Failed to create expense:', err);
    return res.status(500).json({ error: 'Failed to create expense.' });
  }
});

app.patch('/api/expenses/:id/settle', (req, res) => {
  try {
    const { id } = req.params;
    const expenses = readExpenses();
    const index = expenses.findIndex((item) => item.id === id);

    if (index === -1) {
      return res.status(404).json({ error: 'Expense not found.' });
    }

    const desiredState =
      req.body && typeof req.body.settled === 'boolean'
        ? req.body.settled
        : !expenses[index].settled;

    expenses[index] = {
      ...expenses[index],
      settled: desiredState,
    };

    writeExpenses(expenses);
    return res.json(expenses[index]);
  } catch (err) {
    console.error('Failed to update expense:', err);
    return res.status(500).json({ error: 'Failed to update expense.' });
  }
});

app.delete('/api/expenses/:id', (req, res) => {
  try {
    const { id } = req.params;
    const expenses = readExpenses();
    const index = expenses.findIndex((item) => item.id === id);

    if (index === -1) {
      return res.status(404).json({ error: 'Expense not found.' });
    }

    const [removed] = expenses.splice(index, 1);
    writeExpenses(expenses);
    return res.json({ deleted: true, expense: removed });
  } catch (err) {
    console.error('Failed to delete expense:', err);
    return res.status(500).json({ error: 'Failed to delete expense.' });
  }
});

app.listen(PORT, () => {
  console.log(`SplitEase backend listening on port ${PORT}`);
});
