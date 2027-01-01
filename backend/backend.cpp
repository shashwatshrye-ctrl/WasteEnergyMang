#include "backend.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <limits>
#include <queue>
#include <stdexcept>
#include <vector>

namespace wasteenergy {
namespace {

void requireFinite(double value, const char* fieldName) {
    if (!std::isfinite(value)) {
        throw std::invalid_argument(fieldName);
    }
}

}  // namespace

ProjectEstimate estimateProject(const ProjectInputs& inputs) {
    requireFinite(inputs.plantCapacityMw, "Plant capacity must be a finite number.");
    requireFinite(inputs.capacityUtilizationPercent, "Capacity utilization must be a finite number.");
    requireFinite(inputs.dailyWasteTonnes, "Daily waste must be a finite number.");
    requireFinite(inputs.capitalCostCrore, "Capital cost must be a finite number.");
    requireFinite(inputs.grantCrore, "Grant must be a finite number.");
    requireFinite(inputs.averageSbiMclrPercent, "SBI MCLR must be a finite number.");
    requireFinite(inputs.matRatePercent, "MAT rate must be a finite number.");

    if (inputs.plantCapacityMw <= 0.0) {
        throw std::invalid_argument("Plant capacity must be greater than zero.");
    }
    if (inputs.capacityUtilizationPercent <= 0.0 ||
        inputs.capacityUtilizationPercent > 100.0) {
        throw std::invalid_argument("Capacity utilization must be greater than 0% and at most 100%.");
    }
    if (inputs.dailyWasteTonnes <= 0.0) {
        throw std::invalid_argument("Daily waste must be greater than zero.");
    }
    if (inputs.operatingDaysPerYear < 1 || inputs.operatingDaysPerYear > 366) {
        throw std::invalid_argument("Operating days must be between 1 and 366.");
    }
    if (inputs.capitalCostCrore <= 0.0) {
        throw std::invalid_argument("Capital cost must be greater than zero.");
    }
    if (inputs.grantCrore < 0.0 || inputs.grantCrore > inputs.capitalCostCrore) {
        throw std::invalid_argument("Grant must be between zero and the capital cost.");
    }
    if (inputs.projectYear < 1 ||
        inputs.projectYear > RegulatoryNorms::mswUsefulLifeYears) {
        throw std::invalid_argument("Project year must be within the 20-year useful life.");
    }
    if (inputs.averageSbiMclrPercent < 0.0 || inputs.averageSbiMclrPercent > 100.0) {
        throw std::invalid_argument("SBI MCLR must be between 0% and 100%.");
    }
    if (inputs.matRatePercent < 0.0 || inputs.matRatePercent >= 100.0) {
        throw std::invalid_argument("MAT rate must be at least 0% and less than 100%.");
    }

    ProjectEstimate estimate;
    estimate.annualWasteTonnes =
        inputs.dailyWasteTonnes * static_cast<double>(inputs.operatingDaysPerYear);
    estimate.annualGenerationMwh =
        inputs.plantCapacityMw * RegulatoryNorms::hoursPerYear *
        inputs.capacityUtilizationPercent / 100.0;
    estimate.eligibleCapitalCostCrore = inputs.capitalCostCrore - inputs.grantCrore;

    const double annualFirstPeriodDepreciation =
        estimate.eligibleCapitalCostCrore *
        RegulatoryNorms::firstPeriodDepreciationPercent / 100.0;
    const double totalAllowedDepreciation =
        estimate.eligibleCapitalCostCrore *
        (100.0 - RegulatoryNorms::salvageValuePercent) / 100.0;

    if (inputs.projectYear <= RegulatoryNorms::firstPeriodDepreciationYears) {
        estimate.depreciationRatePercent =
            RegulatoryNorms::firstPeriodDepreciationPercent;
        estimate.annualDepreciationCrore = annualFirstPeriodDepreciation;
    } else {
        const int remainingYears =
            RegulatoryNorms::mswUsefulLifeYears -
            RegulatoryNorms::firstPeriodDepreciationYears;
        const double remainingDepreciation =
            totalAllowedDepreciation -
            annualFirstPeriodDepreciation *
                RegulatoryNorms::firstPeriodDepreciationYears;
        estimate.annualDepreciationCrore =
            remainingDepreciation / static_cast<double>(remainingYears);
        estimate.depreciationRatePercent =
            estimate.eligibleCapitalCostCrore == 0.0
                ? 0.0
                : estimate.annualDepreciationCrore /
                      estimate.eligibleCapitalCostCrore * 100.0;
    }

    estimate.loanInterestRatePercent =
        inputs.averageSbiMclrPercent +
        RegulatoryNorms::loanInterestSpreadPercent;
    estimate.workingCapitalInterestRatePercent =
        inputs.averageSbiMclrPercent +
        RegulatoryNorms::workingCapitalInterestSpreadPercent;
    estimate.grossedUpReturnOnEquityPercent =
        RegulatoryNorms::returnOnEquityPercent /
        (1.0 - inputs.matRatePercent / 100.0);

    requireFinite(estimate.annualWasteTonnes, "Calculated annual waste exceeds the supported range.");
    requireFinite(estimate.annualGenerationMwh, "Calculated generation exceeds the supported range.");
    requireFinite(estimate.eligibleCapitalCostCrore, "Calculated capital cost exceeds the supported range.");
    requireFinite(estimate.annualDepreciationCrore, "Calculated depreciation exceeds the supported range.");
    requireFinite(estimate.loanInterestRatePercent, "Calculated loan interest exceeds the supported range.");
    requireFinite(estimate.workingCapitalInterestRatePercent,
                  "Calculated working-capital interest exceeds the supported range.");
    requireFinite(estimate.grossedUpReturnOnEquityPercent,
                  "Calculated return on equity exceeds the supported range.");

    return estimate;
}

LifetimeResult projectLifetime(
    const ProjectInputs& inputs,
    const LifetimeInputs& lifetime) {
    requireFinite(lifetime.debtSharePercent, "Debt share must be a finite number.");
    requireFinite(lifetime.omPercentOfCapital, "O&M cost must be a finite number.");
    requireFinite(lifetime.omEscalationPercent, "O&M escalation must be a finite number.");
    requireFinite(lifetime.auxiliaryConsumptionPercent,
                  "Auxiliary consumption must be a finite number.");
    requireFinite(lifetime.tippingFeeRupeesPerTonne, "Tipping fee must be a finite number.");

    if (lifetime.debtSharePercent < 0.0 || lifetime.debtSharePercent > 100.0) {
        throw std::invalid_argument("Debt share must be between 0% and 100%.");
    }
    if (lifetime.omPercentOfCapital < 0.0 || lifetime.omPercentOfCapital > 100.0) {
        throw std::invalid_argument("O&M cost must be between 0% and 100% of capital cost.");
    }
    if (lifetime.omEscalationPercent < 0.0 || lifetime.omEscalationPercent > 50.0) {
        throw std::invalid_argument("O&M escalation must be between 0% and 50%.");
    }
    if (lifetime.auxiliaryConsumptionPercent < 0.0 ||
        lifetime.auxiliaryConsumptionPercent >= 100.0) {
        throw std::invalid_argument(
            "Auxiliary consumption must be at least 0% and less than 100%.");
    }
    if (lifetime.tippingFeeRupeesPerTonne < 0.0) {
        throw std::invalid_argument("Tipping fee cannot be negative.");
    }

    constexpr double rupeesPerCrore = 1e7;
    constexpr double rupeesPerKwhFromCrorePerMwh = 1e4;

    ProjectInputs yearInputs = inputs;
    yearInputs.projectYear = 1;
    const ProjectEstimate base = estimateProject(yearInputs);

    const double debtShare = lifetime.debtSharePercent / 100.0;
    const double loanRate = base.loanInterestRatePercent / 100.0;
    const double workingCapitalRate = base.workingCapitalInterestRatePercent / 100.0;
    const double receivablesShare = RegulatoryNorms::receivablesDays / 365.0;
    const double omHeldShare =
        1.0 / 12.0 + RegulatoryNorms::maintenanceSparesPercentOfOm / 100.0;
    const double equityCrore = base.eligibleCapitalCostCrore * (1.0 - debtShare);
    const double returnOnEquityCrore =
        equityCrore * base.grossedUpReturnOnEquityPercent / 100.0;
    const double tippingIncomeCrore =
        base.annualWasteTonnes * lifetime.tippingFeeRupeesPerTonne / rupeesPerCrore;

    LifetimeResult result;
    result.netGenerationMwhPerYear =
        base.annualGenerationMwh * (1.0 - lifetime.auxiliaryConsumptionPercent / 100.0);
    result.discountRatePercent =
        debtShare * base.loanInterestRatePercent * (1.0 - inputs.matRatePercent / 100.0) +
        (1.0 - debtShare) * RegulatoryNorms::returnOnEquityPercent;
    result.years.reserve(RegulatoryNorms::mswUsefulLifeYears);

    double loanCrore = base.eligibleCapitalCostCrore * debtShare;
    double omCrore = inputs.capitalCostCrore * lifetime.omPercentOfCapital / 100.0;
    double discountFactor = 1.0;
    double discountedRevenue = 0.0;
    double discountedGeneration = 0.0;

    for (int year = 1; year <= RegulatoryNorms::mswUsefulLifeYears; ++year) {
        yearInputs.projectYear = year;

        LifetimeYear entry;
        entry.year = year;
        entry.depreciationCrore = estimateProject(yearInputs).annualDepreciationCrore;
        entry.returnOnEquityCrore = returnOnEquityCrore;
        entry.omCrore = omCrore;
        entry.tippingIncomeCrore = tippingIncomeCrore;

        // Loan repayment is deemed equal to the depreciation allowed that year.
        const double repayment = std::min(loanCrore, entry.depreciationCrore);
        entry.loanInterestCrore = (loanCrore - repayment / 2.0) * loanRate;
        loanCrore -= repayment;
        entry.loanOutstandingCrore = loanCrore;

        // Receivables depend on revenue, which includes the interest on those
        // receivables, so revenue is solved for directly.
        const double beforeReceivables =
            entry.depreciationCrore + entry.loanInterestCrore +
            entry.returnOnEquityCrore + omCrore +
            workingCapitalRate * omCrore * omHeldShare - tippingIncomeCrore;
        entry.revenueRequiredCrore =
            beforeReceivables > 0.0
                ? beforeReceivables / (1.0 - workingCapitalRate * receivablesShare)
                : beforeReceivables;
        entry.workingCapitalInterestCrore =
            workingCapitalRate *
            (omCrore * omHeldShare +
             receivablesShare * std::max(0.0, entry.revenueRequiredCrore));
        entry.costRupeesPerKwh = entry.revenueRequiredCrore /
                                 result.netGenerationMwhPerYear *
                                 rupeesPerKwhFromCrorePerMwh;
        requireFinite(entry.costRupeesPerKwh, "Calculated unit cost exceeds the supported range.");

        discountedRevenue += entry.revenueRequiredCrore * discountFactor;
        discountedGeneration += result.netGenerationMwhPerYear * discountFactor;
        discountFactor /= 1.0 + result.discountRatePercent / 100.0;
        omCrore *= 1.0 + lifetime.omEscalationPercent / 100.0;
        result.years.push_back(entry);
    }

    result.levelisedCostRupeesPerKwh =
        discountedRevenue / discountedGeneration * rupeesPerKwhFromCrorePerMwh;
    requireFinite(result.levelisedCostRupeesPerKwh,
                  "Calculated levelised cost exceeds the supported range.");
    return result;
}

GrantForPrice grantForPrice(
    const ProjectInputs& inputs,
    const LifetimeInputs& lifetime,
    double targetRupeesPerKwh) {
    requireFinite(targetRupeesPerKwh, "Target price must be a finite number.");
    if (targetRupeesPerKwh <= 0.0) {
        throw std::invalid_argument("Target price must be greater than zero.");
    }

    const auto priceWith = [&](double grantCrore) {
        ProjectInputs changed = inputs;
        changed.grantCrore = grantCrore;
        return projectLifetime(changed, lifetime).levelisedCostRupeesPerKwh;
    };

    GrantForPrice result;
    result.priceWithoutGrant = priceWith(0.0);
    result.lowestPrice = priceWith(inputs.capitalCostCrore);
    if (result.priceWithoutGrant <= targetRupeesPerKwh) return result;

    // The price only ever falls as the grant grows, so halve the range until
    // it is far narrower than a rupee. `high` always meets the target.
    double low = 0.0;
    double high = inputs.capitalCostCrore;
    if (result.lowestPrice <= targetRupeesPerKwh) {
        for (int i = 0; i < 60; ++i) {
            const double middle = (low + high) / 2.0;
            (priceWith(middle) <= targetRupeesPerKwh ? high : low) = middle;
        }
    }
    result.grantCrore = high;
    return result;
}

namespace {

constexpr int maxPlants = 16;
constexpr double budgetStepCrore = 0.5;
constexpr double wasteStepTonnesPerDay = 10.0;
constexpr double maxBudgetCrore = 2000.0;
constexpr double maxWasteTonnesPerDay = 10000.0;

// The portfolio problem rounded onto the knapsack grid: limits down, plant
// needs up, so a plan that fits the grid always fits the real limits.
struct KnapsackGrid {
    int budgetSteps = 0;
    int wasteSteps = 0;
    int totalBudgetUnits = 0;
    int totalWasteUnits = 0;
    int budgetUnits[maxPlants]{};
    int wasteUnits[maxPlants]{};
    double annualGeneration[maxPlants]{};
};

KnapsackGrid buildGrid(
    const OptimizationInputs& inputs,
    const WastePlantOption* plants,
    int plantCount) {
    requireFinite(inputs.capitalBudgetCrore, "Capital budget must be a finite number.");
    requireFinite(inputs.availableWasteTonnesPerDay, "Available waste must be a finite number.");
    if (inputs.capitalBudgetCrore < 0.0 || inputs.capitalBudgetCrore > maxBudgetCrore) {
        throw std::invalid_argument("Capital budget must be between 0 and 2000 crore.");
    }
    if (inputs.availableWasteTonnesPerDay < 0.0 ||
        inputs.availableWasteTonnesPerDay > maxWasteTonnesPerDay) {
        throw std::invalid_argument("Available waste must be between 0 and 10000 tonnes per day.");
    }
    if (plantCount < 0 || plantCount > maxPlants || (plantCount > 0 && plants == nullptr)) {
        throw std::invalid_argument("The optimizer accepts between 0 and 16 plant options.");
    }

    KnapsackGrid grid;
    grid.budgetSteps = static_cast<int>(
        std::floor(inputs.capitalBudgetCrore / budgetStepCrore + 1e-10));
    grid.wasteSteps = static_cast<int>(
        std::floor(inputs.availableWasteTonnesPerDay / wasteStepTonnesPerDay + 1e-10));

    for (int i = 0; i < plantCount; ++i) {
        const auto& plant = plants[i];
        requireFinite(plant.capacityMw, "Plant capacity must be a finite number.");
        requireFinite(
            plant.capacityUtilizationPercent,
            "Capacity utilization must be a finite number.");
        requireFinite(plant.dailyWasteTonnes, "Plant waste input must be a finite number.");
        requireFinite(plant.capitalCostCrore, "Plant capital cost must be a finite number.");

        if (plant.capacityMw <= 0.0) {
            throw std::invalid_argument("Plant capacity must be greater than zero.");
        }
        if (plant.capacityUtilizationPercent <= 0.0 ||
            plant.capacityUtilizationPercent > 100.0) {
            throw std::invalid_argument(
                "Plant capacity utilization must be greater than 0% and at most 100%.");
        }
        if (plant.dailyWasteTonnes <= 0.0 ||
            plant.dailyWasteTonnes > maxWasteTonnesPerDay) {
            throw std::invalid_argument(
                "Plant waste input must be greater than 0 and at most 10000 tonnes per day.");
        }
        if (plant.capitalCostCrore <= 0.0 || plant.capitalCostCrore > maxBudgetCrore) {
            throw std::invalid_argument(
                "Plant capital cost must be greater than 0 and at most 2000 crore.");
        }

        grid.budgetUnits[i] = static_cast<int>(
            std::ceil(plant.capitalCostCrore / budgetStepCrore - 1e-10));
        grid.wasteUnits[i] = static_cast<int>(
            std::ceil(plant.dailyWasteTonnes / wasteStepTonnesPerDay - 1e-10));
        grid.annualGeneration[i] =
            plant.capacityMw * RegulatoryNorms::hoursPerYear *
            plant.capacityUtilizationPercent / 100.0;
        requireFinite(grid.annualGeneration[i], "Calculated generation exceeds the supported range.");
        grid.totalBudgetUnits += grid.budgetUnits[i];
        grid.totalWasteUnits += grid.wasteUnits[i];
    }
    return grid;
}

// Best generation within every (budget, waste) pair up to the given sizes.
std::vector<double> bestWithin(
    const KnapsackGrid& grid,
    int plantCount,
    int budgetSteps,
    int wasteSteps) {
    const std::size_t width = static_cast<std::size_t>(wasteSteps) + 1;
    std::vector<double> best((static_cast<std::size_t>(budgetSteps) + 1) * width, 0.0);
    for (int i = 0; i < plantCount; ++i) {
        for (int budget = budgetSteps; budget >= grid.budgetUnits[i]; --budget) {
            double* target = &best[static_cast<std::size_t>(budget) * width];
            const double* source =
                &best[static_cast<std::size_t>(budget - grid.budgetUnits[i]) * width];
            for (int waste = wasteSteps; waste >= grid.wasteUnits[i]; --waste) {
                target[waste] = std::max(
                    target[waste],
                    source[waste - grid.wasteUnits[i]] + grid.annualGeneration[i]);
            }
        }
    }
    return best;
}

}  // namespace

OptimizationResult optimizePortfolio(
    const OptimizationInputs& inputs,
    const WastePlantOption* plants,
    int plantCount) {
    const KnapsackGrid grid = buildGrid(inputs, plants, plantCount);
    const auto& budgetUnits = grid.budgetUnits;
    const auto& wasteUnits = grid.wasteUnits;
    const auto& annualGeneration = grid.annualGeneration;

    // Limits beyond what building every plant would use cannot change the plan.
    const int budgetSteps = std::min(grid.budgetSteps, grid.totalBudgetUnits);
    const int wasteSteps = std::min(grid.wasteSteps, grid.totalWasteUnits);
    const std::size_t wasteWidth = static_cast<std::size_t>(wasteSteps + 1);
    const std::size_t stateCount =
        static_cast<std::size_t>(budgetSteps + 1) * wasteWidth;

    std::vector<double> bestGeneration(stateCount, -1.0);
    bestGeneration[0] = 0.0;
    std::vector<std::uint8_t> selectedAtStage(
        static_cast<std::size_t>(plantCount) * stateCount, 0);

    for (int i = 0; i < plantCount; ++i) {
        if (budgetUnits[i] > budgetSteps || wasteUnits[i] > wasteSteps) {
            continue;
        }

        const std::size_t stageOffset = static_cast<std::size_t>(i) * stateCount;
        for (int budget = budgetSteps; budget >= budgetUnits[i]; --budget) {
            for (int waste = wasteSteps; waste >= wasteUnits[i]; --waste) {
                const std::size_t target =
                    static_cast<std::size_t>(budget) * wasteWidth +
                    static_cast<std::size_t>(waste);
                const std::size_t source =
                    static_cast<std::size_t>(budget - budgetUnits[i]) * wasteWidth +
                    static_cast<std::size_t>(waste - wasteUnits[i]);
                if (bestGeneration[source] < 0.0) {
                    continue;
                }

                const double candidate = bestGeneration[source] + annualGeneration[i];
                requireFinite(candidate, "Portfolio generation exceeds the supported range.");
                if (candidate > bestGeneration[target] + 1e-9) {
                    bestGeneration[target] = candidate;
                    selectedAtStage[stageOffset + target] = 1;
                }
            }
        }
    }

    std::size_t bestState = 0;
    double maximumGeneration = 0.0;
    for (std::size_t state = 0; state < stateCount; ++state) {
        if (bestGeneration[state] > maximumGeneration + 1e-9) {
            maximumGeneration = bestGeneration[state];
            bestState = state;
        }
    }

    int remainingBudget = static_cast<int>(bestState / wasteWidth);
    int remainingWaste = static_cast<int>(bestState % wasteWidth);
    OptimizationResult result;
    result.annualGenerationMwh = maximumGeneration;

    for (int i = plantCount - 1; i >= 0; --i) {
        const std::size_t state =
            static_cast<std::size_t>(remainingBudget) * wasteWidth +
            static_cast<std::size_t>(remainingWaste);
        const std::size_t decision =
            static_cast<std::size_t>(i) * stateCount + state;
        if (selectedAtStage[decision] == 0) {
            continue;
        }

        result.selectedIndices[result.selectedCount++] = i;
        result.capitalCostCrore += plants[i].capitalCostCrore;
        result.dailyWasteTonnes += plants[i].dailyWasteTonnes;
        remainingBudget -= budgetUnits[i];
        remainingWaste -= wasteUnits[i];
    }

    std::reverse(
        result.selectedIndices,
        result.selectedIndices + result.selectedCount);
    result.approximateCapitalBudgetUsedCrore =
        static_cast<double>(bestState / wasteWidth) * budgetStepCrore;
    result.approximateWasteUsedTonnesPerDay =
        static_cast<double>(bestState % wasteWidth) * wasteStepTonnesPerDay;
    return result;
}

PortfolioFrontiers portfolioFrontiers(
    const OptimizationInputs& inputs,
    const WastePlantOption* plants,
    int plantCount) {
    const KnapsackGrid grid = buildGrid(inputs, plants, plantCount);
    const int budgetCap = std::min(
        static_cast<int>(maxBudgetCrore / budgetStepCrore), grid.totalBudgetUnits);
    const int wasteCap = std::min(
        static_cast<int>(maxWasteTonnesPerDay / wasteStepTonnesPerDay), grid.totalWasteUnits);
    const int budgetNow = std::min(grid.budgetSteps, budgetCap);
    const int wasteNow = std::min(grid.wasteSteps, wasteCap);

    PortfolioFrontiers result;
    const auto addIfBetter = [](std::vector<FrontierPoint>& points, double limit, double value) {
        if (points.empty() || value > points.back().annualGenerationMwh + 1e-9) {
            points.push_back({limit, value});
        }
    };

    const auto byBudget = bestWithin(grid, plantCount, budgetCap, wasteNow);
    for (int budget = 0; budget <= budgetCap; ++budget) {
        const std::size_t row = static_cast<std::size_t>(budget) * (wasteNow + 1);
        addIfBetter(result.byCapitalCrore, budget * budgetStepCrore, byBudget[row + wasteNow]);
    }

    const auto byWaste = bestWithin(grid, plantCount, budgetNow, wasteCap);
    const std::size_t lastRow = static_cast<std::size_t>(budgetNow) * (wasteCap + 1);
    for (int waste = 0; waste <= wasteCap; ++waste) {
        addIfBetter(
            result.byWasteTonnesPerDay, waste * wasteStepTonnesPerDay, byWaste[lastRow + waste]);
    }
    return result;
}

DispatchResult dispatchGeneration(
    const DispatchInputs& inputs,
    const PriorityLoadOption* loads,
    int loadCount) {
    constexpr int maxLoads = 16;
    if (loadCount < 0 || loadCount > maxLoads || (loadCount > 0 && loads == nullptr)) {
        throw std::invalid_argument("Between 0 and 16 priority loads are supported.");
    }
    requireFinite(inputs.availableGenerationMwhPerDay, "Available generation must be finite.");
    requireFinite(inputs.streetLampWattage, "Street lamp wattage must be finite.");
    requireFinite(inputs.streetLampHoursPerNight, "Street lamp operating hours must be finite.");

    if (inputs.availableGenerationMwhPerDay < 0.0) {
        throw std::invalid_argument("Available generation cannot be negative.");
    }
    if (inputs.streetLampWattage <= 0.0) {
        throw std::invalid_argument("Street lamp wattage must be greater than zero.");
    }
    if (inputs.streetLampHoursPerNight <= 0.0 || inputs.streetLampHoursPerNight > 24.0) {
        throw std::invalid_argument("Street lamp hours must be between 0 and 24.");
    }

    struct QueueItem {
        int originalIndex;
        int priority;
        double demandMwhPerDay;
    };

    // Binary max-heap: highest tier first, then the order the loads were listed.
    const auto servedLater = [](const QueueItem& a, const QueueItem& b) {
        if (a.priority != b.priority) {
            return a.priority < b.priority;
        }
        return a.originalIndex > b.originalIndex;
    };
    std::priority_queue<QueueItem, std::vector<QueueItem>, decltype(servedLater)> queue(
        servedLater);
    for (int i = 0; i < loadCount; ++i) {
        requireFinite(loads[i].demandMwhPerDay, "Load demand must be a finite number.");
        if (loads[i].demandMwhPerDay < 0.0) {
            throw std::invalid_argument("Load demand cannot be negative.");
        }
        queue.push({i, loads[i].priority, loads[i].demandMwhPerDay});
    }

    DispatchResult result;
    result.availableGenerationMwhPerDay = inputs.availableGenerationMwhPerDay;
    result.loadCount = loadCount;

    double remainingEnergy = inputs.availableGenerationMwhPerDay;

    for (int i = 0; i < loadCount; ++i) {
        result.loads[i].index = i;
        result.loads[i].demandMwhPerDay = loads[i].demandMwhPerDay;
        result.loads[i].priority = loads[i].priority;
        result.loads[i].allocatedMwhPerDay = 0.0;
    }

    for (int q = 0; !queue.empty(); ++q) {
        const QueueItem item = queue.top();
        queue.pop();
        result.queueOrder[q] = item.originalIndex;

        const double toAllocate = std::min(remainingEnergy, item.demandMwhPerDay);
        result.loads[item.originalIndex].allocatedMwhPerDay = toAllocate;
        remainingEnergy -= toAllocate;
        if (remainingEnergy < 1e-9) {
            remainingEnergy = 0.0;
        }
    }

    result.remainingEnergyMwhPerDay = remainingEnergy;

    // 1 MWh = 1,000,000 Wh
    // Daily Wh per lamp = streetLampWattage * streetLampHoursPerNight
    // Daily MWh per lamp = (streetLampWattage * streetLampHoursPerNight) / 1,000,000
    const double energyPerLampMwh = (inputs.streetLampWattage * inputs.streetLampHoursPerNight) / 1000000.0;
    const auto wholeLamps = [energyPerLampMwh](double energyMwh) {
        const double lamps = std::floor(energyMwh / energyPerLampMwh + 1e-9);
        return static_cast<int>(
            std::min(lamps, static_cast<double>(std::numeric_limits<int>::max())));
    };
    result.streetLampsPowered = wholeLamps(remainingEnergy);
    result.streetLampsWithoutStorage =
        wholeLamps(remainingEnergy * inputs.streetLampHoursPerNight / 24.0);

    return result;
}

}  // namespace wasteenergy
