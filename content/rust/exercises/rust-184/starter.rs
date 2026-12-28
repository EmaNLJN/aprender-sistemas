fn vendida(entradas: &[i32], numero: i32) -> bool {
    let mut desde = 0;
    let mut hasta = entradas.len() - 1;
    let mut esta = false;
    while desde < hasta {
        let medio = (desde + hasta) / 2;
        if entradas[medio] == numero {
            esta = true;
        }
        if entradas[medio] < numero {
            desde = medio + 1;
        } else {
            hasta = medio;
        }
    }
    esta
}