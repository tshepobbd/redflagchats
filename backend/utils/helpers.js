/**
 * Get monthly credits from product ID
 * @param {string} productId - DodoPayments product ID
 * @returns {number} - Number of credits
 */
const getMonthlyCredits = (productId) => {
  // Hardcoded product IDs (matching DodoPayments dashboard)
  // RedFlag Premium (more expensive - $7/month)
  if (productId === "pdt_0NVieCBXxvhdh1qNhv3ZZ") return 500; // Premium monthly
  // RedFlag Pro (cheaper - $4/month)
  if (productId === "pdt_0NVidxy5zUXtw4otKUpPG") return 300; // Pro monthly
  return 0; // default
};

module.exports = {
  getMonthlyCredits,
};

