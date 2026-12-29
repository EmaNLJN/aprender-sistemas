fn obedecer(programa: &[u8]) -> u8 {
    let mut r1: u8 = 0;
    let mut r2: u8 = 0;
    let mut lugar = 0;
    while programa[lugar] != 0 {
        let accion = programa[lugar] / 16;
        let n = programa[lugar] % 16;
        lugar = lugar + 1;
        todo!("las cuatro órdenes");
    }
    r2
}