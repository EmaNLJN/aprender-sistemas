fn es_peligrosa(renglon: u64) -> bool {
    renglon & 1 != 0 && renglon & 2 != 0 && renglon >> 63 == 0
}