fn usar(renglon: &mut u64, escribe: bool) {
    *renglon = *renglon | 32;
    if escribe {
        *renglon = *renglon | 64;
    }
}

fn barrer(renglon: &mut u64) -> bool {
    let escrita = *renglon & 64 != 0;
    *renglon = *renglon & !96;
    escrita
}