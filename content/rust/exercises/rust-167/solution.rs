fn caja_al_doble(platos: i32) -> i32 {
    let mut lugares = 1;
    let mut copias = 0;
    for guardados in 0..platos {
        if guardados == lugares {
            copias = copias + guardados;
            lugares = lugares * 2;
        }
    }
    copias
}