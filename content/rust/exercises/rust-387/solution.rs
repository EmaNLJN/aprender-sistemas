trait Tramo {
    fn minutos(&self) -> i32;

    fn detalle(&self) -> String {
        format!("{} min", self.minutos())
    }
}

struct Colectivo {
    paradas: i32,
}

struct Caminata {
    cuadras: i32,
}

impl Tramo for Colectivo {
    fn minutos(&self) -> i32 {
        self.paradas * 3
    }
}

impl Tramo for Caminata {
    fn minutos(&self) -> i32 {
        self.cuadras
    }

    fn detalle(&self) -> String {
        format!("{} cuadras a pie", self.cuadras)
    }
}

fn viaje(tramos: &[&dyn Tramo]) -> String {
    let detalles: Vec<String> = tramos.iter().map(|tramo| tramo.detalle()).collect();
    let total: i32 = tramos.iter().map(|tramo| tramo.minutos()).sum();
    format!("{} = {total} min", detalles.join(" + "))
}