# 🧮 Metodologia de Cálculo

## Referências

- FAO Irrigation and Drainage Paper 56 (1998)
- Hargreaves-Samani (1985)
- Open-Meteo API Documentation

## Fórmulas Implementadas

### 1. Evapotranspiração de Referência (ET₀)
Método de Hargreaves-Samani:

ET₀ = 0.0023 × (Tmédia + 17.8) × √(Tmax - Tmin) × Ra

Onde:
- `Tmédia` = temperatura média diária (°C)
- `Tmax`, `Tmin` = temperaturas máxima e mínima (°C)
- `Ra` = radiação extraterrestre (MJ/m²/dia)

### 2. Necessidade Hídrica da Cultura
Necessidade = ET₀ × Kc

### 3. Déficit de Irrigação
PrecipitaçãoEfetiva = Precipitação × (1 - Umidade/100 × 0.3)
DéficitBruto = max(0, Necessidade - PrecipitaçãoEfetiva)
DéficitReal = max(0, DéficitBruto - CapacidadeSoloResidual)

### 4. Volume de Irrigação
Volume (L) = DéficitReal (mm) × Área (m²)

> 1 mm de lâmina d'água sobre 1 m² = 1 litro

## Limitações

- ⚠️ Fórmula simplificada para fins educacionais
- ⚠️ Não considera tipo de solo, vento, radiação solar direta
- ⚠️ Para uso profissional, utilize FAO-56 Penman-Monteith completo