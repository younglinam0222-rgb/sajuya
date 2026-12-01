declare module 'lunar-javascript' {
  class LunarObj {
    getYearInGanZhi(): string
    getYearInGanZhiByLiChun(): string
    getMonthInGanZhi(): string
    getDayInGanZhi(): string
    getTimeInGanZhi(): string
    getSolar(): Solar
    getEightChar(): { getYun(gender: number): { getDaYun(count?: number): {
      getStartYear(): number; getEndYear(): number; getStartAge(): number; getEndAge(): number; getGanZhi(): string }[] } }
  }
  class Solar {
    static fromYmd(year: number, month: number, day: number): Solar
    static fromYmdHms(year: number, month: number, day: number, hour: number, minute: number, second: number): Solar
    getYear(): number
    getMonth(): number
    getDay(): number
    getLunar(): LunarObj
  }
  class Lunar {
    static fromYmd(year: number, month: number, day: number): LunarObj
  }
  class LunarMonth {
    getDayCount(): number
    getFirstJulianDay(): number
    getMonth(): number
    isLeap(): boolean
  }
  class LunarYear {
    static fromYear(year: number): LunarYear
    getLeapMonth(): number
    getMonth(lunarMonth: number): LunarMonth | null
  }
  const exportObj: { Lunar: typeof Lunar; Solar: typeof Solar; LunarYear: typeof LunarYear; LunarUtil:{SHI_SHEN:Record<string,string>; ZHI_HIDE_GAN:Record<string,string[]>} }
  export = exportObj
}
