use std::collections::HashMap;

fn racha_mas_larga(movimientos: &[i64]) -> usize {
    let mut primera_vez: HashMap<i64, usize> = HashMap::from([(0, 0)]);
    let mut plata = 0;
    let mut mejor = 0;
    for (i, movimiento) in movimientos.iter().enumerate() {
        plata += movimiento;
        let dia = i + 1;
        let primero = *primera_vez.entry(plata).or_insert(dia);
        mejor = mejor.max(dia - primero);
    }
    mejor
}
