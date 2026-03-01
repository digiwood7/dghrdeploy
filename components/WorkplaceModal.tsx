"use client";

import { useState, useEffect } from "react";
import { X, Search } from "lucide-react";
import DaumPostcode from "react-daum-postcode";
import { Map, MapMarker, Circle, useKakaoLoader } from "react-kakao-maps-sdk";
import type { Workplace } from "@/types/workplace";

type WorkplaceModalProps = {
  workplace: Workplace | null;
  onClose: () => void;
  onSave: (workplace: Omit<Workplace, "id">) => void;
};

export default function WorkplaceModal({
  workplace,
  onClose,
  onSave,
}: WorkplaceModalProps) {
  const [loading] = useKakaoLoader({
    appkey: "60df1a112116ed0edfb3de3e6d849a7a",
    libraries: ["services"],
  });

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [latitude, setLatitude] = useState(35.21870);
  const [longitude, setLongitude] = useState(128.69090);
  const [radiusMeter, setRadiusMeter] = useState(150);
  const [showPostcode, setShowPostcode] = useState(false);

  useEffect(() => {
    if (workplace) {
      setName(workplace.name);
      setAddress(workplace.address);
      setLatitude(workplace.latitude);
      setLongitude(workplace.longitude);
      setRadiusMeter(workplace.radius_meter);
    }
  }, [workplace]);

  const handleAddressComplete = (data: any) => {
    setAddress(data.address);
    setShowPostcode(false);

    // 주소를 좌표로 변환
    if (window.kakao && window.kakao.maps) {
      const geocoder = new window.kakao.maps.services.Geocoder();
      geocoder.addressSearch(data.address, (result: any, status: any) => {
        if (status === window.kakao.maps.services.Status.OK) {
          setLatitude(parseFloat(result[0].y));
          setLongitude(parseFloat(result[0].x));
        }
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      alert("출퇴근 장소명을 입력해주세요.");
      return;
    }

    if (!address.trim()) {
      alert("주소를 검색해주세요.");
      return;
    }

    onSave({
      name,
      address,
      latitude,
      longitude,
      radius_meter: radiusMeter,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* 헤더 */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-800">
            {workplace ? "출퇴근 장소 수정" : "출퇴근 장소 추가하기"}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* 폼 */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* 출퇴근 장소명 */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              출퇴근 장소명 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="출퇴근 장소명을 입력하세요"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          {/* 근무지 주소 */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              근무지 주소 <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={address}
                readOnly
                placeholder="주소 입력"
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 cursor-not-allowed"
              />
              <button
                type="button"
                onClick={() => setShowPostcode(true)}
                className="flex items-center gap-2 px-4 py-2 text-white rounded-lg hover:opacity-90 transition"
                style={{ backgroundColor: "var(--color-digiwood-green)" }}
              >
                <Search size={16} />
                검색
              </button>
            </div>
          </div>

          {/* 다음 우편번호 검색 */}
          {showPostcode && (
            <div className="border border-gray-300 rounded-lg overflow-hidden">
              <DaumPostcode
                onComplete={handleAddressComplete}
                onClose={() => setShowPostcode(false)}
                autoClose={false}
                style={{ height: "400px" }}
              />
            </div>
          )}

          {/* 출퇴근 수단 */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              출퇴근 수단 <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked
                  readOnly
                  className="w-4 h-4"
                />
                <span className="text-sm text-gray-700">좌표</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  disabled
                  className="w-4 h-4"
                />
                <span className="text-sm text-gray-400">WiFi</span>
              </label>
            </div>
          </div>

          {/* 좌표 설정 */}
          {address && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <label className="block text-sm font-semibold text-gray-700">
                  좌표
                </label>
                <div className="text-sm text-gray-600">
                  ({latitude.toFixed(5)}, {longitude.toFixed(5)})
                </div>
              </div>

              {/* 좌표 반경 설정 */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  좌표 반경(m)
                </label>
                <input
                  type="number"
                  value={radiusMeter}
                  onChange={(e) => setRadiusMeter(parseInt(e.target.value) || 150)}
                  min="50"
                  max="1000"
                  className="w-32 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>

              {/* 카카오 지도 */}
              <div className="border border-gray-300 rounded-lg overflow-hidden">
                <Map
                  center={{ lat: latitude, lng: longitude }}
                  style={{ width: "100%", height: "400px" }}
                  level={3}
                >
                  <MapMarker position={{ lat: latitude, lng: longitude }} />
                  <Circle
                    center={{ lat: latitude, lng: longitude }}
                    radius={radiusMeter}
                    strokeWeight={2}
                    strokeColor="#00A86B"
                    strokeOpacity={0.8}
                    strokeStyle="solid"
                    fillColor="#00A86B"
                    fillOpacity={0.2}
                  />
                </Map>
              </div>
              <p className="text-xs text-gray-500">
                * 지도 내 마커를 움직여 출퇴근 장소의 좌표를 설정하세요.
              </p>
            </div>
          )}

          {/* 버튼 */}
          <div className="flex gap-3 justify-end pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
            >
              취소
            </button>
            <button
              type="submit"
              className="px-6 py-2 text-white rounded-lg hover:opacity-90 transition"
              style={{ backgroundColor: "var(--color-digiwood-green)" }}
            >
              추가하기
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
