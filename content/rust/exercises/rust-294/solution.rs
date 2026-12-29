fn paginas_que_toca(desde: u32, largo: u32) -> u32 {
    ((desde + largo - 1) >> 12) - (desde >> 12) + 1
}