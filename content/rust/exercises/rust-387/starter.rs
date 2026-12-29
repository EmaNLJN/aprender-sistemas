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
        todo!("un minuto por cuadra")
    }

    fn detalle(&self) -> String {
        todo!("cuántas cuadras a pie")
    }
}

fn viaje(tramos: &[&dyn Tramo]) -> String {
    todo!("los detalles, y el total")
}