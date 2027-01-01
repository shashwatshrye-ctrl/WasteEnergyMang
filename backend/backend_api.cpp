#include "backend.h"

#include <cerrno>
#include <cmath>
#include <cstddef>
#include <cstdlib>
#include <iomanip>
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>

namespace {

double parseDouble(const char* text) {
    errno = 0;
    char* end = nullptr;
    const double value = std::strtod(text, &end);
    if (errno == ERANGE || end == text || *end != '\0' || !std::isfinite(value)) {
        throw std::invalid_argument("API values must be finite numbers.");
    }
    return value;
}

int parseInteger(const char* text) {
    const double value = parseDouble(text);
    if (value < 0.0 || value > 1000000.0 || std::floor(value) != value) {
        throw std::invalid_argument("API counts must be non-negative whole numbers.");
    }
    return static_cast<int>(value);
}

wasteenergy::ProjectInputs parseProject(char* argv[]) {
    return {
        parseDouble(argv[2]),
        parseDouble(argv[3]),
        parseDouble(argv[4]),
        parseInteger(argv[5]),
        parseDouble(argv[6]),
        parseDouble(argv[7]),
        parseInteger(argv[8]),
        parseDouble(argv[9]),
        parseDouble(argv[10])};
}

wasteenergy::LifetimeInputs parseLifetime(char* argv[]) {
    return {
        parseDouble(argv[11]),
        parseDouble(argv[12]),
        parseDouble(argv[13]),
        parseDouble(argv[14]),
        parseDouble(argv[15])};
}

void printLifetime(int argc, char* argv[]) {
    if (argc != 16) {
        throw std::invalid_argument("Lifetime cost requires exactly fourteen numeric inputs.");
    }

    const auto result =
        wasteenergy::projectLifetime(parseProject(argv), parseLifetime(argv));

    std::cout << "{\"netGenerationMwhPerYear\":" << result.netGenerationMwhPerYear
              << ",\"discountRatePercent\":" << result.discountRatePercent
              << ",\"levelisedCostRupeesPerKwh\":" << result.levelisedCostRupeesPerKwh
              << ",\"years\":[";
    for (std::size_t i = 0; i < result.years.size(); ++i) {
        const auto& year = result.years[i];
        if (i != 0) std::cout << ',';
        std::cout << "{\"year\":" << year.year
                  << ",\"depreciationCrore\":" << year.depreciationCrore
                  << ",\"loanInterestCrore\":" << year.loanInterestCrore
                  << ",\"returnOnEquityCrore\":" << year.returnOnEquityCrore
                  << ",\"omCrore\":" << year.omCrore
                  << ",\"workingCapitalInterestCrore\":" << year.workingCapitalInterestCrore
                  << ",\"tippingIncomeCrore\":" << year.tippingIncomeCrore
                  << ",\"revenueRequiredCrore\":" << year.revenueRequiredCrore
                  << ",\"loanOutstandingCrore\":" << year.loanOutstandingCrore
                  << ",\"costRupeesPerKwh\":" << year.costRupeesPerKwh << "}";
    }
    std::cout << "]}\n";
}

void printGrant(int argc, char* argv[]) {
    if (argc != 17) {
        throw std::invalid_argument("Grant requires exactly fifteen numeric inputs.");
    }

    const auto result = wasteenergy::grantForPrice(
        parseProject(argv), parseLifetime(argv), parseDouble(argv[16]));

    std::cout << "{\"grantCrore\":" << result.grantCrore
              << ",\"priceWithoutGrant\":" << result.priceWithoutGrant
              << ",\"lowestPrice\":" << result.lowestPrice << "}\n";
}

void printEstimate(int argc, char* argv[]) {
    if (argc != 11) {
        throw std::invalid_argument("Estimate requires exactly nine numeric inputs.");
    }

    const auto inputs = parseProject(argv);
    const auto estimate = wasteenergy::estimateProject(inputs);

    std::cout << "{\"annualWasteTonnes\":" << estimate.annualWasteTonnes
              << ",\"annualGenerationMwh\":" << estimate.annualGenerationMwh
              << ",\"eligibleCapitalCostCrore\":" << estimate.eligibleCapitalCostCrore
              << ",\"depreciationRatePercent\":" << estimate.depreciationRatePercent
              << ",\"annualDepreciationCrore\":" << estimate.annualDepreciationCrore
              << ",\"loanInterestRatePercent\":" << estimate.loanInterestRatePercent
              << ",\"workingCapitalInterestRatePercent\":"
              << estimate.workingCapitalInterestRatePercent
              << ",\"grossedUpReturnOnEquityPercent\":"
              << estimate.grossedUpReturnOnEquityPercent << "}\n";
}

void printFrontier(const std::vector<wasteenergy::FrontierPoint>& points) {
    std::cout << '[';
    for (std::size_t i = 0; i < points.size(); ++i) {
        if (i != 0) std::cout << ',';
        std::cout << "{\"limit\":" << points[i].limit
                  << ",\"annualGenerationMwh\":" << points[i].annualGenerationMwh << "}";
    }
    std::cout << ']';
}

void printOptimization(int argc, char* argv[]) {
    if (argc < 5) {
        throw std::invalid_argument(
            "Optimization requires a budget, available waste, plant count, and plant data.");
    }

    const double budget = parseDouble(argv[2]);
    const double availableWaste = parseDouble(argv[3]);
    const int plantCount = parseInteger(argv[4]);
    if (plantCount > 16 || argc != 5 + plantCount * 4) {
        throw std::invalid_argument("Optimization requires four values for each of up to 16 plants.");
    }

    wasteenergy::WastePlantOption plants[16]{};
    for (int i = 0; i < plantCount; ++i) {
        const int offset = 5 + i * 4;
        plants[i] = {
            parseDouble(argv[offset]),
            parseDouble(argv[offset + 1]),
            parseDouble(argv[offset + 2]),
            parseDouble(argv[offset + 3])};
    }

    const wasteenergy::OptimizationInputs limits{budget, availableWaste};
    const auto result = wasteenergy::optimizePortfolio(limits, plants, plantCount);
    const auto frontiers = wasteenergy::portfolioFrontiers(limits, plants, plantCount);

    std::cout << "{\"annualGenerationMwh\":" << result.annualGenerationMwh
              << ",\"dailyWasteTonnes\":" << result.dailyWasteTonnes
              << ",\"capitalCostCrore\":" << result.capitalCostCrore
              << ",\"approximateCapitalBudgetUsedCrore\":"
              << result.approximateCapitalBudgetUsedCrore
              << ",\"approximateWasteUsedTonnesPerDay\":"
              << result.approximateWasteUsedTonnesPerDay
              << ",\"selectedIndices\":[";
    for (int i = 0; i < result.selectedCount; ++i) {
        if (i != 0) {
            std::cout << ',';
        }
        std::cout << result.selectedIndices[i];
    }
    std::cout << "],\"capitalFrontier\":";
    printFrontier(frontiers.byCapitalCrore);
    std::cout << ",\"wasteFrontier\":";
    printFrontier(frontiers.byWasteTonnesPerDay);
    std::cout << "}\n";
}

void printDispatch(int argc, char* argv[]) {
    if (argc < 6) {
        throw std::invalid_argument(
            "Dispatch requires available generation, lamp wattage, lamp hours, load count, and load data.");
    }

    const double availableGeneration = parseDouble(argv[2]);
    const double streetLampWattage = parseDouble(argv[3]);
    const double streetLampHours = parseDouble(argv[4]);
    const int loadCount = parseInteger(argv[5]);

    if (loadCount > 16 || argc != 6 + loadCount * 2) {
        throw std::invalid_argument("Dispatch requires priority and demand for each load.");
    }

    wasteenergy::PriorityLoadOption loads[16]{};
    for (int i = 0; i < loadCount; ++i) {
        const int offset = 6 + i * 2;
        loads[i] = {
            i,
            parseInteger(argv[offset]),
            parseDouble(argv[offset + 1])};
    }

    const auto result = wasteenergy::dispatchGeneration(
        wasteenergy::DispatchInputs{availableGeneration, streetLampWattage, streetLampHours},
        loads,
        loadCount);

    std::cout << "{\"availableGenerationMwhPerDay\":" << result.availableGenerationMwhPerDay
              << ",\"remainingEnergyMwhPerDay\":" << result.remainingEnergyMwhPerDay
              << ",\"streetLampsPowered\":" << result.streetLampsPowered
              << ",\"streetLampsWithoutStorage\":" << result.streetLampsWithoutStorage
              << ",\"loads\":[";
    for (int i = 0; i < result.loadCount; ++i) {
        if (i != 0) std::cout << ',';
        std::cout << "{\"index\":" << result.loads[i].index
                  << ",\"priority\":" << result.loads[i].priority
                  << ",\"demandMwhPerDay\":" << result.loads[i].demandMwhPerDay
                  << ",\"allocatedMwhPerDay\":" << result.loads[i].allocatedMwhPerDay
                  << "}";
    }
    std::cout << "],\"queueOrder\":[";
    for (int i = 0; i < result.loadCount; ++i) {
        if (i != 0) std::cout << ',';
        std::cout << result.queueOrder[i];
    }
    std::cout << "]}\n";
}

}  // namespace

int main(int argc, char* argv[]) {
    std::cout << std::setprecision(15);
    try {
        if (argc < 2) {
            throw std::invalid_argument("Choose the estimate, lifetime, grant, optimize, or dispatch API operation.");
        }

        const std::string operation(argv[1]);
        if (operation == "estimate") {
            printEstimate(argc, argv);
        } else if (operation == "lifetime") {
            printLifetime(argc, argv);
        } else if (operation == "grant") {
            printGrant(argc, argv);
        } else if (operation == "optimize") {
            printOptimization(argc, argv);
        } else if (operation == "dispatch") {
            printDispatch(argc, argv);
        } else {
            throw std::invalid_argument("Unknown API operation.");
        }
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 2;
    }

    return 0;
}
