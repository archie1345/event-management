const regionApi = "https://wilayah.id/api";

export type Region = { code: string; name: string };

export async function getRegions(path: string): Promise<Region[]> {
  const response = await fetch(`${regionApi}/${path}.json`, {
    next: { revalidate: 86_400 },
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error("Daftar wilayah sedang tidak tersedia.");
  const result = (await response.json()) as { data?: Region[] };
  if (!Array.isArray(result.data))
    throw new Error("Daftar wilayah sedang tidak tersedia.");
  return result.data;
}

export async function resolveVenueRegion(
  provinceCode: string,
  cityCode: string,
  districtCode: string,
) {
  if (
    !/^\d{2}$/.test(provinceCode) ||
    !new RegExp(`^${provinceCode}\\.\\d{2}$`).test(cityCode) ||
    !districtCode.startsWith(cityCode + ".") ||
    !/^\d{2}\.\d{2}\.\d{2}$/.test(districtCode)
  )
    return null;
  const [provinces, cities, districts] = await Promise.all([
    getRegions("provinces"),
    getRegions(`regencies/${provinceCode}`),
    getRegions(`districts/${cityCode}`),
  ]);
  const province = provinces.find((region) => region.code === provinceCode);
  const city = cities.find((region) => region.code === cityCode);
  const district = districts.find((region) => region.code === districtCode);
  if (!province || !city || !district) return null;
  return {
    provinceCode,
    province: province.name,
    cityCode,
    city: city.name,
    districtCode,
    district: district.name,
  };
}
