struct Termo {
    capacidad: i32,
    agua: i32,
}

impl Termo {
    fn falta(&self) -> i32 {
        self.capacidad - self.agua
    }

    fn alcanza_para(&self, mates: i32) -> bool {
        self.agua >= mates * 50
    }
}