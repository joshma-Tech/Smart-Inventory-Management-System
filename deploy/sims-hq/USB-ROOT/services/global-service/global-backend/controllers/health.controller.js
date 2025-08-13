export const health = (req, res) => {
  const info = getHealth();
  res.json(info);
};

export const version = (req, res) => {
  const info = getHealth(); // or a separate getVersion() if you prefer
  res.json({ version: info.version });
};