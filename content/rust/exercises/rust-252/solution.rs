fn obedecer(programa: &[u8]) -> u8 {
    let mut r1: u8 = 0;
    let mut r2: u8 = 0;
    let mut lugar = 0;
    while programa[lugar] != 0 {
        let accion = programa[lugar] / 16;
        let n = programa[lugar] % 16;
        lugar = lugar + 1;
        if accion == 1 {
            r1 = n;
        }
        if accion == 2 {
            r2 = r2 + n;
        }
        if accion == 3 {
            r1 = r1 - n;
        }
        if accion == 4 && r1 != 0 {
            lugar = n as usize;
        }
    }
    r2
}